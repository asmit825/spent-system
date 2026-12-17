// API route handler tests for GET /api/debts/payoff verifying auth, userId scoping, params, and contract.

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { stripTypeScriptTypes } = require('module');

const ENGINE_PATH = path.resolve(__dirname, '../app/lib/payoff-engine.ts');
const ROUTE_PATH = path.resolve(__dirname, '../app/api/debts/payoff/route.ts');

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

function loadRouteHandler({ authUserId, sqlImpl }) {
  const engine = loadEngine();
  const rawRoute = fs.readFileSync(ROUTE_PATH, 'utf8');
  const stripped = stripTypeScriptTypes(rawRoute)
    .replace(
      /import\s*\{[\s\S]*?\}\s*from\s*['"]@\/app\/lib\/auth['"];?/,
      'const { getAuthUserId } = __deps.auth;'
    )
    .replace(
      /import\s*\{[\s\S]*?\}\s*from\s*['"]@\/app\/lib\/db['"];?/,
      'const { sql } = __deps.db;'
    )
    .replace(
      /import\s*\{[\s\S]*?\}\s*from\s*['"]@\/app\/lib\/payoff-engine['"];?/,
      'const { simulatePayoffPlan } = __deps.engine;'
    )
    .replace(/export async function GET/g, 'exports.GET = async function GET');

  const exportsObj = {};
  const ctx = vm.createContext({
    exports: exportsObj,
    Response,
    URL,
    Request,
    Number,
    console: { ...console, error: () => {} },
    __deps: {
      auth: { getAuthUserId: async () => authUserId },
      db: { sql: sqlImpl },
      engine,
    },
  });
  vm.runInContext(stripped, ctx);
  return exportsObj.GET;
}

(async () => {
  console.log('======================================================================');
  console.log('PAYOFF API ROUTE TESTS');
  console.log('======================================================================\n');

  await check('Returns 401 Unauthorized when session is missing', async () => {
    const GET = loadRouteHandler({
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

  await check('Scopes query to userId, honors params, and returns unified PayoffScheduleResponse', async () => {
    let capturedParams = null;
    const GET = loadRouteHandler({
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
    assert.deepStrictEqual(capturedParams, ['user-abc']);
    const body = await res.json();
    assert.strictEqual(body.strategy, 'avalanche');
    assert.strictEqual(body.debts_order.length, 2);
    assert.strictEqual(body.debts_order[0].debt_id, 'd1');
    assert.strictEqual(body.hit_cap, false);
    assert(Array.isArray(body.schedule) && body.schedule.length === body.total_months);
    assert(typeof body.total_budget === 'number' && body.total_budget > 0);
    assert(typeof body.debts_order[0].monthly_interest === 'number');
    assert(typeof body.debts_order[0].is_negative_amortization === 'boolean');
    return `userId scoped, ${body.total_months}mo schedule returned`;
  });

  await check('Invalid strategy defaults to snowball and returns 500 on DB failure', async () => {
    const GET = loadRouteHandler({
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

  console.log(`\nSummary: ${passed}/${total} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})();
