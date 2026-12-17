// API and domain tests for /api/debts/payoff, commit/committed routes, and loadDebtsWithCalculated parity.

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { stripTypeScriptTypes } = require('module');

const ENGINE_PATH = path.resolve(__dirname, '../app/lib/payoff-engine.ts');
const PAYOFF_LIB_PATH = path.resolve(__dirname, '../app/lib/payoff.ts');
const ROUTE_PATH = path.resolve(__dirname, '../app/api/debts/payoff/route.ts');
const COMMIT_ROUTE_PATH = path.resolve(__dirname, '../app/api/debts/payoff/commit/route.ts');
const COMMITTED_ROUTE_PATH = path.resolve(__dirname, '../app/api/debts/payoff/committed/route.ts');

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

function loadEngine() {
  const stripped = stripTypeScriptTypes(fs.readFileSync(ENGINE_PATH, 'utf8'))
    .replace(/export type\s+[^;]+;/g, '')
    .replace(/export interface\s+\w+\s*\{[\s\S]*?\n\}/g, '')
    .replace(/export function\s+(\w+)/g, 'exports.$1 = $1; function $1');
  const exportsObj = {};
  vm.runInContext(
    stripped,
    vm.createContext({ exports: exportsObj, Math, Date, Number, Array, Object, Set })
  );
  return exportsObj;
}

function loadModule(filePath, { authUserId, sqlImpl }) {
  const engine = loadEngine();
  const stripped = stripTypeScriptTypes(fs.readFileSync(filePath, 'utf8'))
    .replace(/export interface\s+\w+\s*\{[\s\S]*?\n\}/g, '')
    .replace(
      /import\s*\{[\s\S]*?\}\s*from\s*['"]@\/app\/lib\/auth['"];?/,
      'const { getAuthUserId } = __deps.auth;'
    )
    .replace(
      /import\s*\{[\s\S]*?\}\s*from\s*['"](?:@\/app\/lib\/db|\.\/db)['"];?/,
      'const { sql } = __deps.db;'
    )
    .replace(
      /import\s*\{[\s\S]*?\}\s*from\s*['"]@\/app\/lib\/payoff-engine['"];?/,
      'const { simulatePayoffPlan } = __deps.engine;'
    )
    .replace(/export async function\s+(\w+)/g, 'exports.$1 = $1; async function $1')
    .replace(/export function\s+(\w+)/g, 'exports.$1 = $1; function $1');

  const exportsObj = {};
  const ctx = vm.createContext({
    exports: exportsObj,
    Response,
    URL,
    Request,
    Number,
    Math,
    Map,
    Array,
    crypto,
    console: { ...console, error: () => {} },
    __deps: {
      auth: { getAuthUserId: async () => authUserId },
      db: { sql: sqlImpl },
      engine,
    },
  });
  vm.runInContext(stripped, ctx);
  return exportsObj;
}

(async () => {
  console.log('======================================================================');
  console.log('PAYOFF API & COMMITTED PLAN ROUTE TESTS');
  console.log('======================================================================\n');

  await check('GET /api/debts/payoff returns 401 Unauthorized when session is missing', async () => {
    const { GET } = loadModule(ROUTE_PATH, {
      authUserId: null,
      sqlImpl: async () => {
        throw new Error('SQL must not run unauthenticated');
      },
    });
    const res = await GET(new Request('http://localhost/api/debts/payoff'));
    assert.strictEqual(res.status, 401);
    const body = await res.json();
    assert.strictEqual(body.error, 'Unauthorized');
    return '401 Unauthorized';
  });

  await check('GET /api/debts/payoff scopes to userId, honors params, and matches schedule invariants', async () => {
    let capturedParams = null;
    const { GET } = loadModule(ROUTE_PATH, {
      authUserId: 'user-abc',
      sqlImpl: async (strings, ...values) => {
        const text = strings.join(' ? ');
        assert(text.includes('WHERE user_id ='), 'Query must filter by user_id');
        capturedParams = values;
        return {
          rows: [
            { id: 'd1', name: 'Card A', balance: '500', interest_rate: '24', minimum_payment: '50' },
            { id: 'd2', name: 'Card B', balance: '2000', interest_rate: '18', minimum_payment: '75' },
            { id: 'd3', name: 'Excluded', balance: '900', interest_rate: '10', minimum_payment: '40' },
          ],
        };
      },
    });
    const req = new Request(
      'http://localhost/api/debts/payoff?strategy=avalanche&extra_payment=150&exclude_ids=d3&target_months=24'
    );
    const res = await GET(req);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(JSON.stringify(capturedParams), JSON.stringify(['user-abc']));
    const body = await res.json();
    assert.strictEqual(body.strategy, 'avalanche');
    assert.strictEqual(body.debts_order.length, 2);
    assert.strictEqual(body.hit_cap, false);
    assert(Array.isArray(body.schedule) && body.schedule.length === body.total_months);

    const last = body.schedule[body.schedule.length - 1];
    assert(last.remaining_total <= 0.01, 'Final remaining_total must be <= 0.01');
    assert(
      Math.abs(last.cumulative_interest - body.total_interest_paid) <= 0.05,
      'Schedule cumulative_interest must match total_interest_paid'
    );
    for (const d of body.debts_order) {
      const paidOffIdx = body.schedule.findIndex((row) => row.payments[d.debt_id]?.paid_off);
      assert.strictEqual(paidOffIdx + 1, d.months_to_payoff, `months_to_payoff parity for ${d.debt_id}`);
    }
    return `userId scoped, ${body.total_months}mo schedule and debt order consistent`;
  });

  await check('GET /api/debts/payoff returns 500 on DB failure', async () => {
    const { GET } = loadModule(ROUTE_PATH, {
      authUserId: 'user-abc',
      sqlImpl: async () => {
        throw new Error('DB down');
      },
    });
    const res = await GET(new Request('http://localhost/api/debts/payoff?strategy=invalid'));
    assert.strictEqual(res.status, 500);
    const body = await res.json();
    assert(typeof body.error === 'string' && body.error.length > 0);
    return '500 JSON error on DB exception';
  });

  await check('POST /api/debts/payoff/commit enforces 401 and scopes writes to userId', async () => {
    const unauth = loadModule(COMMIT_ROUTE_PATH, {
      authUserId: null,
      sqlImpl: async () => ({ rows: [] }),
    });
    const unauthRes = await unauth.POST(new Request('http://localhost/api/debts/payoff/commit', { method: 'POST', body: '{}' }));
    assert.strictEqual(unauthRes.status, 401);

    const queries = [];
    const authed = loadModule(COMMIT_ROUTE_PATH, {
      authUserId: 'user-xyz',
      sqlImpl: async (strings, ...values) => {
        const text = strings.join(' ? ');
        queries.push({ text, values });
        if (text.includes('SELECT * FROM committed_payoff_plan')) {
          return {
            rows: [
              {
                id: values[0],
                user_id: 'user-xyz',
                strategy: 'avalanche',
                extra_payment: 50,
                target_months: 18,
                excluded_debt_ids: 'd2,d3',
              },
            ],
          };
        }
        return { rows: [] };
      },
    });
    const res = await authed.POST(
      new Request('http://localhost/api/debts/payoff/commit', {
        method: 'POST',
        body: JSON.stringify({
          strategy: 'avalanche',
          extra_payment: 50,
          target_months: 18,
          excluded_debt_ids: ['d2', 'd3'],
        }),
      })
    );
    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert(queries[0].text.includes('DELETE FROM committed_payoff_plan WHERE user_id ='));
    assert.strictEqual(queries[0].values[0], 'user-xyz');
    assert.strictEqual(queries[1].values[1], 'user-xyz');
    assert.strictEqual(JSON.stringify(body.excluded_debt_ids), JSON.stringify(['d2', 'd3']));
    return '401 guarded + userId DELETE/INSERT scoped';
  });

  await check('GET & DELETE /api/debts/payoff/committed enforce 401 and scope to userId', async () => {
    const unauth = loadModule(COMMITTED_ROUTE_PATH, {
      authUserId: null,
      sqlImpl: async () => ({ rows: [] }),
    });
    assert.strictEqual((await unauth.GET()).status, 401);
    assert.strictEqual((await unauth.DELETE()).status, 401);

    const captured = [];
    const authed = loadModule(COMMITTED_ROUTE_PATH, {
      authUserId: 'user-xyz',
      sqlImpl: async (strings, ...values) => {
        captured.push({ text: strings.join(' ? '), values });
        if (strings[0].includes('SELECT')) {
          return {
            rows: [
              {
                id: 'plan-1',
                strategy: 'snowball',
                extra_payment: '25',
                target_months: '12',
                excluded_debt_ids: 'd9',
                committed_at: '2026-12-01T00:00:00Z',
              },
            ],
          };
        }
        return { rows: [] };
      },
    });
    const getRes = await authed.GET();
    assert.strictEqual(getRes.status, 200);
    const getBody = await getRes.json();
    assert.strictEqual(getBody.extra_payment, 25);
    assert.strictEqual(getBody.target_months, 12);
    assert.strictEqual(JSON.stringify(getBody.excluded_debt_ids), JSON.stringify(['d9']));
    const delRes = await authed.DELETE();
    assert.strictEqual(delRes.status, 204);
    assert(captured.every((q) => q.text.includes('WHERE user_id =') && q.values[0] === 'user-xyz'));
    return 'GET 200 + DELETE 204 scoped to userId';
  });

  await check('loadDebtsWithCalculated preserves minimum, due_now, and payoff_plan compatibility', async () => {
    const payoffLib = loadModule(PAYOFF_LIB_PATH, {
      authUserId: 'user-1',
      sqlImpl: async (strings, ...values) => {
        const text = strings.join(' ? ');
        assert(text.includes('user_id ='), 'SQL must filter by user_id');
        assert.strictEqual(values[0], 'user-1');
        if (text.includes('FROM committed_payoff_plan')) {
          return {
            rows: [{ strategy: 'snowball', extra_payment: '100', target_months: null, excluded_debt_ids: '' }],
          };
        }
        return {
          rows: [
            {
              id: 'd-min',
              name: 'Auto',
              balance: '5000',
              interest_rate: '5',
              minimum_payment: '150',
              amount_due_immediately: '0',
              account_id: null,
              due_day_of_month: 5,
              debt_type: 'car_loan',
              debt_quality: 'neutral',
              payment_strategy: 'minimum',
              created_at: '2026-01-01',
              url: null,
            },
            {
              id: 'd-due',
              name: 'Medical',
              balance: '400',
              interest_rate: '0',
              minimum_payment: '50',
              amount_due_immediately: '250',
              account_id: null,
              due_day_of_month: 10,
              debt_type: 'medical',
              debt_quality: 'bad',
              payment_strategy: 'due_now',
              created_at: '2026-01-01',
              url: null,
            },
            {
              id: 'd-plan',
              name: 'Small Card',
              balance: '300',
              interest_rate: '22',
              minimum_payment: '35',
              amount_due_immediately: '0',
              account_id: null,
              due_day_of_month: 15,
              debt_type: 'credit_card',
              debt_quality: 'bad',
              payment_strategy: 'payoff_plan',
              created_at: '2026-01-01',
              url: null,
            },
          ],
        };
      },
    });

    const out = await payoffLib.loadDebtsWithCalculated('user-1');
    const byId = Object.fromEntries(out.map((d) => [d.id, d]));
    assert.strictEqual(byId['d-min'].calculated_payment, 150);
    assert.strictEqual(byId['d-due'].calculated_payment, 250);
    // Small Card ($300, min $35) is sorted first by balance (300 < 400 < 5000) and receives +$100 extra = $135
    assert.strictEqual(byId['d-plan'].calculated_payment, 135);
    return 'minimum=150, due_now=250, payoff_plan=135';
  });

  console.log(`\nSummary: ${passed}/${total} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})();
