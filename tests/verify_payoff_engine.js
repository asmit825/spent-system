// Unit tests for app/lib/payoff-engine.ts cascading rollover simulation and negative-amortization diagnostics.

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { stripTypeScriptTypes } = require('module');

const ENGINE_PATH = path.resolve(__dirname, '../app/lib/payoff-engine.ts');

let total = 0;
let passed = 0;
let failed = 0;

function check(name, fn) {
  total++;
  try {
    const detail = fn();
    passed++;
    console.log(`  ✓ PASS: ${name}${detail ? ` (${detail})` : ''}`);
  } catch (err) {
    failed++;
    console.error(`  ✗ FAIL: ${name} -> ${err.message}`);
  }
}

function loadEngine() {
  const source = fs.readFileSync(ENGINE_PATH, 'utf8');
  const stripped = stripTypeScriptTypes(source);
  const cjs = stripped
    .replace(/export type\s+[^;]+;/g, '')
    .replace(/export interface\s+\w+\s*\{[\s\S]*?\n\}/g, '')
    .replace(/export function\s+(\w+)/g, 'exports.$1 = $1; function $1');
  const exportsObj = {};
  const ctx = vm.createContext({ exports: exportsObj, Math, Date, Number, Array, Object, Set });
  vm.runInContext(cjs, ctx);
  return exportsObj;
}

console.log('======================================================================');
console.log('PAYOFF ENGINE UNIT TESTS');
console.log('======================================================================\n');

const engine = loadEngine();

check('Empty portfolio returns clean zeroed PayoffScheduleResponse', () => {
  const res = engine.simulatePayoffPlan([], { strategy: 'snowball' });
  assert.strictEqual(res.strategy, 'snowball');
  assert.strictEqual(res.total_months, 0);
  assert.strictEqual(res.total_interest_paid, 0);
  assert.strictEqual(res.total_budget, 0);
  assert.strictEqual(res.hit_cap, false);
  assert.strictEqual(JSON.stringify(res.debts_order), '[]');
  assert.strictEqual(JSON.stringify(res.schedule), '[]');
  return '0 months, $0 interest, hit_cap=false';
});

check('Deterministic Snowball tie-breaking: balance ASC, then APR DESC', () => {
  const debts = [
    { id: 'a', name: 'Card Low APR', balance: 1000, interest_rate: 12, minimum_payment: 50 },
    { id: 'b', name: 'Card High APR', balance: 1000, interest_rate: 24, minimum_payment: 50 },
    { id: 'c', name: 'Card Bigger', balance: 2500, interest_rate: 30, minimum_payment: 80 },
  ];
  const res = engine.simulatePayoffPlan(debts, { strategy: 'snowball' });
  assert.strictEqual(
    JSON.stringify(res.debts_order.map((d) => d.debt_id)),
    JSON.stringify(['b', 'a', 'c'])
  );
  return 'Order: b -> a -> c';
});

check('Deterministic Avalanche tie-breaking: APR DESC, then balance ASC', () => {
  const debts = [
    { id: 'a', name: 'Big Same APR', balance: 3000, interest_rate: 22, minimum_payment: 90 },
    { id: 'b', name: 'Small Same APR', balance: 1200, interest_rate: 22, minimum_payment: 50 },
    { id: 'c', name: 'Lower APR', balance: 500, interest_rate: 10, minimum_payment: 25 },
  ];
  const res = engine.simulatePayoffPlan(debts, { strategy: 'avalanche' });
  assert.strictEqual(
    JSON.stringify(res.debts_order.map((d) => d.debt_id)),
    JSON.stringify(['b', 'a', 'c'])
  );
  return 'Order: b -> a -> c';
});

check('Respects exclude_ids filter before simulation', () => {
  const debts = [
    { id: 'd1', name: 'Exclude Me', balance: 500, interest_rate: 25, minimum_payment: 25 },
    { id: 'd2', name: 'Keep Me', balance: 1000, interest_rate: 12, minimum_payment: 100 },
  ];
  const res = engine.simulatePayoffPlan(debts, {
    strategy: 'snowball',
    excludeIds: ['d1'],
  });
  assert.strictEqual(res.debts_order.length, 1);
  assert.strictEqual(res.debts_order[0].debt_id, 'd2');
  return 'Excluded d1 cleanly';
});

check('Multi-debt same-month payoff cascades surplus across remaining debts without early break', () => {
  const debts = [
    { id: 'd1', name: 'Tiny 1', balance: 100, interest_rate: 0, minimum_payment: 80 },
    { id: 'd2', name: 'Tiny 2', balance: 120, interest_rate: 0, minimum_payment: 90 },
    { id: 'd3', name: 'Larger', balance: 1000, interest_rate: 0, minimum_payment: 100 },
  ];
  // Total budget = 80 + 90 + 100 + 200 extra = 470/mo.
  // Month 1: d1 needs 100 (uses 80 min + 20 extra -> 180 left). d2 needs 120 (90 min + 30 -> 150 left).
  // Remaining 150 + 100 min = 250 must cascade to d3 in the SAME month!
  const res = engine.simulatePayoffPlan(debts, { strategy: 'snowball', extraPayment: 200 });
  const m0 = res.schedule[0];
  assert.strictEqual(m0.payments.d1.pay, 100);
  assert.strictEqual(m0.payments.d1.paid_off, true);
  assert.strictEqual(m0.payments.d2.pay, 120);
  assert.strictEqual(m0.payments.d2.paid_off, true);
  assert.strictEqual(m0.payments.d3.pay, 250);
  assert.strictEqual(m0.payments.d3.remaining, 750);
  assert.strictEqual(m0.total, 470);
  return 'All $470 budget cascaded across 3 debts in Month 1';
});

check('Negative-amortization debt rescued by cascading rollover avoids 600-month trap', () => {
  // Capital One -1 has $3,000 @ 29.99% ($74.98/mo interest) with $60 minimum (negative amortization on its own).
  // Small Card pays off fast and rolls $250/mo forward to rescue Capital One -1.
  const debts = [
    { id: 'small', name: 'Small Card', balance: 400, interest_rate: 18, minimum_payment: 250 },
    { id: 'cap1', name: 'Capital One -1', balance: 3000, interest_rate: 29.99, minimum_payment: 60 },
  ];
  const diag = engine.diagnoseDebt(debts[1]);
  assert.strictEqual(diag.is_negative_amortization, true);
  assert(diag.monthly_interest > 74 && diag.monthly_interest < 76);
  assert(diag.shortfall > 14.9 && diag.shortfall < 15.1);

  const res = engine.simulatePayoffPlan(debts, { strategy: 'snowball' });
  assert.strictEqual(res.hit_cap, false);
  assert(res.total_months < 24, `Expected payoff < 24mo, got ${res.total_months}`);
  assert(res.total_interest_paid < 1500, `Expected bounded interest, got ${res.total_interest_paid}`);
  const capOrder = res.debts_order.find((d) => d.debt_id === 'cap1');
  assert.strictEqual(capOrder.is_negative_amortization, true);
  assert.strictEqual(capOrder.hit_cap, false);
  assert(Math.abs(capOrder.shortfall - diag.shortfall) < 0.01);
  return `Rescued in ${res.total_months} months, interest $${res.total_interest_paid.toFixed(2)}`;
});

check('Unpayable solo negative-amortization debt hits 600-month cap cleanly with finite numbers and 120-month schedule', () => {
  const debts = [
    { id: 'cap1', name: 'Capital One -1', balance: 10000, interest_rate: 30, minimum_payment: 100 },
  ];
  // Monthly interest = $250 > $100 minimum
  const res = engine.simulatePayoffPlan(debts, { strategy: 'snowball' });
  assert.strictEqual(res.total_months, 600);
  assert.strictEqual(res.hit_cap, true);
  assert.strictEqual(res.schedule.length, 120);
  assert.strictEqual(res.debts_order[0].months_to_payoff, 600);
  assert.strictEqual(res.debts_order[0].hit_cap, true);
  assert.strictEqual(res.debts_order[0].is_negative_amortization, true);
  assert(Number.isFinite(res.total_interest_paid) && res.total_interest_paid > 0);
  return `hit_cap=true, total_months=600, schedule.length=120`;
});

check('Schedule invariants: cumulative_interest monotonic and remaining_total decreases to zero', () => {
  const debts = [
    { id: 'a', name: 'Visa', balance: 1500, interest_rate: 19.9, minimum_payment: 65 },
    { id: 'b', name: 'Auto', balance: 4500, interest_rate: 6.5, minimum_payment: 180 },
  ];
  const res = engine.simulatePayoffPlan(debts, { strategy: 'avalanche', extraPayment: 100 });
  assert(res.total_months < 36 && res.schedule.length === res.total_months);
  let prevInterest = 0;
  let prevRemaining = debts.reduce((s, d) => s + d.balance, 0);
  for (const row of res.schedule) {
    assert(row.cumulative_interest >= prevInterest - 0.01, 'cumulative_interest must be monotonic');
    assert(row.remaining_total <= prevRemaining + 0.01, 'remaining_total must decrease');
    prevInterest = row.cumulative_interest;
    prevRemaining = row.remaining_total;
  }
  const last = res.schedule[res.schedule.length - 1];
  assert(last.remaining_total <= 0.01, `Final remaining_total should be 0, got ${last.remaining_total}`);
  assert(
    Math.abs(last.cumulative_interest - res.total_interest_paid) <= 0.05,
    `Curve interest ${last.cumulative_interest} must match summary ${res.total_interest_paid}`
  );
  return `${res.total_months}mo verified against curve ($${res.total_interest_paid.toFixed(2)})`;
});

check('Target months increases required_payment via PMT and completes within target window', () => {
  const debts = [
    { id: 'a', name: 'Loan', balance: 6000, interest_rate: 12, minimum_payment: 100 },
  ];
  const res = engine.simulatePayoffPlan(debts, { strategy: 'snowball', targetMonths: 12 });
  assert(res.total_months <= 12, `Expected <= 12mo, got ${res.total_months}`);
  assert(res.debts_order[0].required_payment > 530, 'Required payment should use PMT for 12mo');
  assert.strictEqual(res.total_budget, res.debts_order[0].required_payment);
  return `12mo target -> $${res.debts_order[0].required_payment}/mo in ${res.total_months}mo`;
});

console.log(`\nSummary: ${passed}/${total} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
