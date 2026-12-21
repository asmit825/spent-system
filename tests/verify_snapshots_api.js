// Unit and API tests for daily snapshot normalization, /api/snapshots routes, and account visibility storage.

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { stripTypeScriptTypes } = require('module');

const SNAPSHOTS_LIB_PATH = path.resolve(__dirname, '../app/lib/snapshots.ts');
const SNAPSHOTS_DB_PATH = path.resolve(__dirname, '../app/lib/snapshots-db.ts');
const SNAPSHOTS_ROUTE_PATH = path.resolve(__dirname, '../app/api/snapshots/route.ts');
const SNAPSHOT_ID_ROUTE_PATH = path.resolve(__dirname, '../app/api/snapshots/[id]/route.ts');
const STORAGE_LIB_PATH = path.resolve(
  __dirname,
  '../app/dashboard/this-month/hooks/accountVisibilityStorage.ts'
);

let total = 0;
let passed = 0;
let failed = 0;

async function check(name, fn) {
  total++;
  try {
    const detail = await fn();
    passed++;
    console.log(`  ✓ PASS: ${name}${detail ? ` (${detail})` : ''}`);
  } catch (err) {
    failed++;
    console.error(`  ✗ FAIL: ${name} -> ${err.message}`);
  }
}

function loadSnapshotsLib() {
  const stripped = stripTypeScriptTypes(fs.readFileSync(SNAPSHOTS_LIB_PATH, 'utf8'))
    .replace(/export interface\s+\w+[\s\S]*?\n\}/g, '')
    .replace(/export function\s+(\w+)/g, 'exports.$1 = $1; function $1');
  const exportsObj = {};
  vm.runInContext(
    stripped,
    vm.createContext({
      exports: exportsObj,
      Math,
      Date,
      Number,
      String,
      Boolean,
      Array,
      Object,
      JSON,
      RegExp,
    })
  );
  return exportsObj;
}

function loadSnapshotsDb(sqlImpl) {
  const stripped = stripTypeScriptTypes(fs.readFileSync(SNAPSHOTS_DB_PATH, 'utf8'))
    .replace(
      /import\s*\{[\s\S]*?\}\s*from\s*['"]@\/app\/lib\/db['"];?/,
      'const { sql } = __deps.db;'
    )
    .replace(/export function\s+(\w+)/g, 'exports.$1 = $1; function $1');
  const exportsObj = {};
  vm.runInContext(
    stripped,
    vm.createContext({
      exports: exportsObj,
      Promise,
      __deps: { db: { sql: sqlImpl } },
    })
  );
  return exportsObj;
}

function loadRouteModule(filePath, { authUserId, sqlImpl }) {
  const snapshotsLib = loadSnapshotsLib();
  const snapshotsDb = loadSnapshotsDb(sqlImpl);
  const stripped = stripTypeScriptTypes(fs.readFileSync(filePath, 'utf8'))
    .replace(
      /import\s*\{[\s\S]*?\}\s*from\s*['"]@\/app\/lib\/auth['"];?/,
      'const { getAuthUserId } = __deps.auth;'
    )
    .replace(
      /import\s*\{[\s\S]*?\}\s*from\s*['"]@\/app\/lib\/db['"];?/,
      'const { sql } = __deps.db;'
    )
    .replace(
      /import\s*\{[\s\S]*?\}\s*from\s*['"]@\/app\/lib\/snapshots-db['"];?/,
      'const { ensureDailySnapshotsTable } = __deps.snapshotsDb;'
    )
    .replace(
      /import\s*\{[\s\S]*?\}\s*from\s*['"]@\/app\/lib\/snapshots['"];?/,
      'const { mapSnapshotListRow, mapSnapshotDetailRow, validateAndNormalizeSnapshotInput } = __deps.snapshotsLib;'
    )
    .replace(/export async function\s+(\w+)/g, 'exports.$1 = $1; async function $1');

  const exportsObj = {};
  vm.runInContext(
    stripped,
    vm.createContext({
      exports: exportsObj,
      Response,
      Request,
      URL,
      Number,
      String,
      Date,
      Math,
      Array,
      Object,
      JSON,
      crypto,
      console: { ...console, error: () => {} },
      __deps: {
        auth: { getAuthUserId: async () => authUserId },
        db: { sql: sqlImpl },
        snapshotsDb,
        snapshotsLib,
      },
    })
  );
  return exportsObj;
}

function loadStorageLib(mockWindow) {
  const stripped = stripTypeScriptTypes(fs.readFileSync(STORAGE_LIB_PATH, 'utf8'))
    .replace(/export type\s+[^;]+;/g, '')
    .replace(/export interface\s+\w+[\s\S]*?\n\}/g, '')
    .replace(/export function\s+(\w+)/g, 'exports.$1 = $1; function $1');
  const exportsObj = {};
  vm.runInContext(
    stripped,
    vm.createContext({
      exports: exportsObj,
      window: mockWindow,
      Set,
      Object,
      Array,
      JSON,
    })
  );
  return exportsObj;
}

function buildSampleRequestBody() {
  return {
    snapshot_date: '2026-12-19',
    view_month: 12,
    view_year: 2026,
    note: '  Paid rent and Sapphire card  ',
    payload: {
      month_label: 'December 2026',
      committed_plan: { strategy: 'avalanche', extra_payment: 200, target_months: 18 },
      accounts: [
        {
          id: 'acct-1',
          name: 'Primary Checking',
          account_type: 'checking',
          startingBalance: 3000,
          incomingTotal: 2500,
          incomingReceived: 2500,
          incomingPending: 0,
          paidDeductions: 1200,
          pendingDeductions: 400,
          currentSafeBalance: 4300,
          projectedEndBalance: 3900,
          linkedCount: 2,
          visible: true,
        },
        {
          id: 'acct-2',
          name: 'Reserve Savings',
          account_type: 'savings',
          startingBalance: 1500,
          incomingTotal: 0,
          incomingReceived: 0,
          incomingPending: 0,
          paidDeductions: 0,
          pendingDeductions: 0,
          currentSafeBalance: 1500,
          projectedEndBalance: 1500,
          linkedCount: 0,
          visible: false,
        },
      ],
      income_items: [
        {
          id: 'inc-1',
          source_id: 'src-1',
          name: 'Paycheck 1',
          baseAmount: 2500,
          amount: 2500,
          pay_date: '2026-12-01',
          frequency: 'semimonthly',
          isPaid: true,
        },
        {
          id: 'inc-2',
          source_id: 'src-1',
          name: 'Paycheck 2',
          baseAmount: 2500,
          amount: 2500,
          pay_date: '2026-12-15',
          frequency: 'semimonthly',
          isPaid: false,
        },
      ],
      bills: [
        {
          id: 'exp-1',
          name: 'Rent',
          category: 'Housing',
          dueDay: 1,
          dueLabel: 'Dec 1st',
          accountId: 'acct-1',
          accountName: 'Primary Checking',
          baseAmount: 1000,
          amount: 1000,
          isPaid: true,
          isOverridden: false,
          urgency: 'cleared',
        },
        {
          id: 'exp-2',
          name: 'Internet',
          category: 'Utilities',
          dueDay: 20,
          dueLabel: 'Dec 20th',
          accountId: 'acct-1',
          accountName: 'Primary Checking',
          baseAmount: 100,
          amount: 100,
          isPaid: false,
          isOverridden: false,
          urgency: 'due_soon',
        },
      ],
      debts: [
        {
          id: 'debt-1',
          name: 'Sapphire Card',
          category: 'Credit Card',
          dueDay: 15,
          dueLabel: 'Dec 15th',
          accountId: 'acct-1',
          accountName: 'Primary Checking',
          baseAmount: 75,
          amount: 200,
          isPaid: true,
          isOverridden: true,
          urgency: 'cleared',
          debtBalance: 2400,
          interestRate: 21.99,
          minimumPayment: 75,
          dueImmediately: 200,
          calculatedPayment: 200,
          paymentStrategy: 'payoff_plan',
          activeTier: 'payoff_plan',
        },
        {
          id: 'debt-2',
          name: 'Auto Loan',
          category: 'Car Loan',
          dueDay: 25,
          dueLabel: 'Dec 25th',
          accountId: 'acct-1',
          accountName: 'Primary Checking',
          baseAmount: 300,
          amount: 300,
          isPaid: false,
          isOverridden: false,
          urgency: 'upcoming',
          debtBalance: 9600,
          interestRate: 5.5,
          minimumPayment: 300,
          dueImmediately: 0,
          calculatedPayment: 300,
          paymentStrategy: 'minimum',
          activeTier: 'min',
        },
      ],
      adhoc_items: [{ id: 'adhoc-1', name: 'Gift', amount: 50, isPaid: true }],
    },
  };
}

(async () => {
  console.log('======================================================================');
  console.log('DAILY SNAPSHOTS API & BROWSER VISIBILITY STORAGE TESTS');
  console.log('======================================================================\n');

  await check('validateAndNormalizeSnapshotInput computes authoritative summary math', () => {
    const lib = loadSnapshotsLib();
    const res = lib.validateAndNormalizeSnapshotInput(buildSampleRequestBody());
    assert.strictEqual(res.ok, true);
    const s = res.data.payload.summary;
    assert.strictEqual(res.data.note, 'Paid rent and Sapphire card');
    assert.strictEqual(s.startingBalance, 4500);
    assert.strictEqual(s.totalIncome, 5000);
    assert.strictEqual(s.incomeReceived, 2500);
    assert.strictEqual(s.totalExpenses, 1100);
    assert.strictEqual(s.expensesPaid, 1000);
    assert.strictEqual(s.totalDebtPayments, 500);
    assert.strictEqual(s.debtsPaid, 200);
    assert.strictEqual(s.totalDebtBalance, 12000);
    assert.strictEqual(s.paidObligationCount, 2);
    assert.strictEqual(s.totalObligationCount, 4);
    // Safe Now: 4500 + 2500 - 1000 - 200 - 50 = 5750
    assert.strictEqual(s.currentLiquidSafe, 5750);
    // Month-End: 4500 + 5000 - 1100 - 500 - 50 = 7850
    assert.strictEqual(s.monthEndProjected, 7850);
    return 'safe=$5750, projected=$7850, debtBal=$12000, paid=2/4';
  });

  await check('validateAndNormalizeSnapshotInput rejects invalid month/year/calendar dates', () => {
    const lib = loadSnapshotsLib();
    assert.strictEqual(lib.isValidIsoDate('2026-02-29'), false);
    assert.strictEqual(lib.isValidIsoDate('2024-02-29'), true);
    assert.strictEqual(
      lib.validateAndNormalizeSnapshotInput({ view_month: 13, view_year: 2026, payload: {} }).ok,
      false
    );
    assert.strictEqual(
      lib.validateAndNormalizeSnapshotInput({ view_month: 12, view_year: 1990, payload: {} }).ok,
      false
    );
    assert.strictEqual(
      lib.validateAndNormalizeSnapshotInput({ view_month: 12, view_year: 2026 }).ok,
      false
    );
    return 'rejects out-of-range dates and missing payload';
  });

  await check('GET & POST /api/snapshots enforce 401 and scope strictly to userId', async () => {
    const unauth = loadRouteModule(SNAPSHOTS_ROUTE_PATH, {
      authUserId: null,
      sqlImpl: async () => {
        throw new Error('SQL must not run unauthenticated');
      },
    });
    assert.strictEqual((await unauth.GET(new Request('http://localhost/api/snapshots'))).status, 401);
    assert.strictEqual(
      (
        await unauth.POST(
          new Request('http://localhost/api/snapshots', {
            method: 'POST',
            body: JSON.stringify(buildSampleRequestBody()),
          })
        )
      ).status,
      401
    );

    const captured = [];
    const authed = loadRouteModule(SNAPSHOTS_ROUTE_PATH, {
      authUserId: 'user-snap-1',
      sqlImpl: async (strings, ...values) => {
        const text = strings.join(' ? ');
        if (text.includes('CREATE TABLE') || text.includes('CREATE INDEX')) {
          return { rows: [] };
        }
        captured.push({ text, values });
        if (strings[0].includes('SELECT')) {
          return {
            rows: [
              {
                id: 'snap-1',
                snapshot_date: '2026-12-19',
                captured_at: new Date('2026-12-19T18:00:00.000Z'),
                view_month: 12,
                view_year: 2026,
                note: 'Check',
                current_safe_cash: '5750.00',
                month_end_projected: '7850.00',
                total_balance: '4500.00',
                total_income: '5000.00',
                income_received: '2500.00',
                total_expenses: '1100.00',
                expenses_paid: '1000.00',
                total_debt_payments: '500.00',
                debts_paid: '200.00',
                total_debt_balance: '12000.00',
                paid_count: 2,
                total_count: 4,
              },
            ],
          };
        }
        return { rows: [] };
      },
    });

    const postRes = await authed.POST(
      new Request('http://localhost/api/snapshots', {
        method: 'POST',
        body: JSON.stringify({ ...buildSampleRequestBody(), user_id: 'attacker-id' }),
      })
    );
    assert.strictEqual(postRes.status, 201);
    const created = await postRes.json();
    assert.strictEqual(created.current_safe_cash, 5750);
    assert.strictEqual(captured[0].values[1], 'user-snap-1');

    const getRes = await authed.GET(
      new Request('http://localhost/api/snapshots?month=12&year=2026')
    );
    assert.strictEqual(getRes.status, 200);
    const list = await getRes.json();
    assert.strictEqual(list.length, 1);
    assert.strictEqual(list[0].captured_at, '2026-12-19T18:00:00.000Z');
    assert.strictEqual(captured[1].values[0], 'user-snap-1');
    return '401 guarded, user_id spoof ignored, POST 201 + GET 200';
  });

  await check('GET, PATCH & DELETE /api/snapshots/[id] enforce ownership and return 404/204', async () => {
    const unauth = loadRouteModule(SNAPSHOT_ID_ROUTE_PATH, {
      authUserId: null,
      sqlImpl: async () => ({ rows: [] }),
    });
    assert.strictEqual(
      (await unauth.GET(new Request('http://localhost/api/snapshots/s1'), { params: Promise.resolve({ id: 's1' }) })).status,
      401
    );
    assert.strictEqual(
      (await unauth.DELETE(new Request('http://localhost/api/snapshots/s1'), { params: Promise.resolve({ id: 's1' }) })).status,
      401
    );

    const samplePayloadJson = JSON.stringify(
      loadSnapshotsLib().validateAndNormalizeSnapshotInput(buildSampleRequestBody()).data.payload
    );
    let storedNote = null;

    const authed = loadRouteModule(SNAPSHOT_ID_ROUTE_PATH, {
      authUserId: 'user-owner',
      sqlImpl: async (strings, ...values) => {
        const text = strings.join(' ? ');
        if (text.includes('CREATE TABLE') || text.includes('CREATE INDEX')) {
          return { rows: [] };
        }
        assert(text.includes('user_id ='), 'Query must scope by user_id');
        assert(values.includes('user-owner'), 'Query params must contain authenticated userId');

        if (text.includes('UPDATE daily_snapshots')) {
          storedNote = values[0];
          return { rows: [] };
        }
        if (text.includes('DELETE FROM daily_snapshots')) {
          return { rows: [] };
        }
        if (values[0] === 'missing-id') {
          return { rows: [] };
        }
        return {
          rows: [
            {
              id: 'snap-owned',
              snapshot_date: '2026-12-19',
              captured_at: '2026-12-19T18:00:00.000Z',
              view_month: 12,
              view_year: 2026,
              note: storedNote,
              current_safe_cash: 5750,
              month_end_projected: 7850,
              total_balance: 4500,
              total_income: 5000,
              income_received: 2500,
              total_expenses: 1100,
              expenses_paid: 1000,
              total_debt_payments: 500,
              debts_paid: 200,
              total_debt_balance: 12000,
              paid_count: 2,
              total_count: 4,
              payload_json: samplePayloadJson,
            },
          ],
        };
      },
    });

    const notFound = await authed.GET(new Request('http://localhost/api/snapshots/missing-id'), {
      params: Promise.resolve({ id: 'missing-id' }),
    });
    assert.strictEqual(notFound.status, 404);

    const detailRes = await authed.GET(new Request('http://localhost/api/snapshots/snap-owned'), {
      params: Promise.resolve({ id: 'snap-owned' }),
    });
    assert.strictEqual(detailRes.status, 200);
    const detail = await detailRes.json();
    assert.strictEqual(detail.payload.bills.length, 2);
    assert.strictEqual(detail.payload.debts.length, 2);

    const patchRes = await authed.PATCH(
      new Request('http://localhost/api/snapshots/snap-owned', {
        method: 'PATCH',
        body: JSON.stringify({ note: 'Updated note' }),
      }),
      { params: Promise.resolve({ id: 'snap-owned' }) }
    );
    assert.strictEqual(patchRes.status, 200);
    const patched = await patchRes.json();
    assert.strictEqual(patched.note, 'Updated note');

    const delRes = await authed.DELETE(new Request('http://localhost/api/snapshots/snap-owned'), {
      params: Promise.resolve({ id: 'snap-owned' }),
    });
    assert.strictEqual(delRes.status, 204);
    return '404 for unowned, GET detail, PATCH note, DELETE 204';
  });

  await check('accountVisibilityStorage persists hidden banks and prunes false/corrupt entries', () => {
    const store = new Map();
    const mockWindow = {
      localStorage: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
      },
    };
    const storage = loadStorageLib(mockWindow);
    assert.strictEqual(storage.readAccountVisibility(), null);

    storage.writeAccountVisibility({
      hiddenAccountIds: { 'bank-a': true, 'bank-b': false, 'bank-c': true },
      accountPreset: 'checking',
    });
    const loaded = storage.readAccountVisibility();
    assert.strictEqual(loaded.accountPreset, 'checking');
    assert.strictEqual(
      JSON.stringify(loaded.hiddenAccountIds),
      JSON.stringify({ 'bank-a': true, 'bank-c': true })
    );

    // Corrupt JSON fails gracefully without throwing
    store.set('moneydumb:this-month:account-visibility:v1', '{bad json');
    assert.strictEqual(storage.readAccountVisibility(), null);
    return 'round-trip persistence + false-key pruning + corrupt JSON safety';
  });

  await check('End-to-end SQLite bootstrap + full CRUD lifecycle (POST -> GET list -> GET detail -> PATCH -> DELETE)', async () => {
    const Database = require('better-sqlite3');
    const memDb = new Database(':memory:');
    memDb.pragma('foreign_keys = ON');
    memDb.exec(
      "CREATE TABLE users (id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL)"
    );
    memDb.prepare('INSERT INTO users (id, username, password_hash) VALUES (?, ?, ?)').run(
      'u-e2e',
      'tester',
      'hash'
    );

    const sqliteSql = async (strings, ...values) => {
      const stmt = memDb.prepare(strings.join('?'));
      if (stmt.reader) {
        return { rows: stmt.all(...values) };
      }
      stmt.run(...values);
      return { rows: [] };
    };

    const collection = loadRouteModule(SNAPSHOTS_ROUTE_PATH, {
      authUserId: 'u-e2e',
      sqlImpl: sqliteSql,
    });
    const item = loadRouteModule(SNAPSHOT_ID_ROUTE_PATH, {
      authUserId: 'u-e2e',
      sqlImpl: sqliteSql,
    });

    const createdRes = await collection.POST(
      new Request('http://localhost/api/snapshots', {
        method: 'POST',
        body: JSON.stringify(buildSampleRequestBody()),
      })
    );
    assert.strictEqual(createdRes.status, 201);
    const created = await createdRes.json();

    const listRes = await collection.GET(new Request('http://localhost/api/snapshots'));
    assert.strictEqual(listRes.status, 200);
    const list = await listRes.json();
    assert.strictEqual(list.length, 1);
    assert.strictEqual(list[0].id, created.id);

    const detailRes = await item.GET(new Request(`http://localhost/api/snapshots/${created.id}`), {
      params: Promise.resolve({ id: created.id }),
    });
    assert.strictEqual(detailRes.status, 200);
    const detail = await detailRes.json();
    assert.strictEqual(detail.payload.accounts.length, 2);
    assert.strictEqual(detail.payload.bills.length, 2);
    assert.strictEqual(detail.payload.debts.length, 2);

    const patchRes = await item.PATCH(
      new Request(`http://localhost/api/snapshots/${created.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ note: 'SQLite verified' }),
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    assert.strictEqual(patchRes.status, 200);
    assert.strictEqual((await patchRes.json()).note, 'SQLite verified');

    const delRes = await item.DELETE(new Request(`http://localhost/api/snapshots/${created.id}`), {
      params: Promise.resolve({ id: created.id }),
    });
    assert.strictEqual(delRes.status, 204);

    const afterList = await (await collection.GET(new Request('http://localhost/api/snapshots'))).json();
    assert.strictEqual(afterList.length, 0);
    memDb.close();
    return 'in-memory SQLite table auto-bootstrap + full POST/GET/PATCH/DELETE roundtrip';
  });

  console.log(`\nSummary: ${passed}/${total} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})();
