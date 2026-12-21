// Shared domain types, payload normalization, and DB row mappers for manual This Month daily snapshots.

export interface SnapshotAccountItem {
  id: string;
  name: string;
  account_type: string;
  startingBalance: number;
  incomingTotal: number;
  incomingReceived: number;
  incomingPending: number;
  paidDeductions: number;
  pendingDeductions: number;
  currentSafeBalance: number;
  projectedEndBalance: number;
  linkedCount: number;
  visible: boolean;
}

export interface SnapshotIncomeItem {
  id: string;
  source_id: string | null;
  name: string;
  baseAmount: number;
  amount: number;
  pay_date: string;
  frequency: string;
  isPaid: boolean;
}

export interface SnapshotBillItem {
  id: string;
  name: string;
  category: string;
  dueDay: number;
  dueLabel: string;
  accountId: string | null;
  accountName: string;
  baseAmount: number;
  amount: number;
  isPaid: boolean;
  isOverridden: boolean;
  urgency: string;
}

export interface SnapshotDebtItem {
  id: string;
  name: string;
  category: string;
  dueDay: number;
  dueLabel: string;
  accountId: string | null;
  accountName: string;
  baseAmount: number;
  amount: number;
  isPaid: boolean;
  isOverridden: boolean;
  urgency: string;
  debtBalance: number;
  interestRate: number;
  minimumPayment: number;
  dueImmediately: number;
  calculatedPayment: number;
  paymentStrategy: string;
  activeTier: string;
}

export interface SnapshotAdhocItem {
  id: string;
  name: string;
  amount: number;
  isPaid: boolean;
}

export interface SnapshotCommittedPlan {
  strategy: string;
  extra_payment: number;
  target_months: number | null;
}

export interface SnapshotSummaryMetrics {
  startingBalance: number;
  totalIncome: number;
  incomeReceived: number;
  pendingIncomeCount: number;
  totalExpenses: number;
  expensesPaid: number;
  unpaidExpensesCount: number;
  totalDebtPayments: number;
  debtsPaid: number;
  unpaidDebtsCount: number;
  totalAdhoc: number;
  adhocSpent: number;
  totalObligations: number;
  totalPaidObligations: number;
  totalRemainingObligations: number;
  totalObligationCount: number;
  paidObligationCount: number;
  dueObligationCount: number;
  currentLiquidSafe: number;
  monthEndProjected: number;
  totalDebtBalance: number;
}

export interface SnapshotPayload {
  version: number;
  month_label: string;
  committed_plan: SnapshotCommittedPlan | null;
  summary: SnapshotSummaryMetrics;
  accounts: SnapshotAccountItem[];
  income_items: SnapshotIncomeItem[];
  bills: SnapshotBillItem[];
  debts: SnapshotDebtItem[];
  adhoc_items: SnapshotAdhocItem[];
}

export interface DailySnapshotListItem {
  id: string;
  snapshot_date: string;
  captured_at: string;
  view_month: number;
  view_year: number;
  note: string | null;
  current_safe_cash: number;
  month_end_projected: number;
  total_balance: number;
  total_income: number;
  income_received: number;
  total_expenses: number;
  expenses_paid: number;
  total_debt_payments: number;
  debts_paid: number;
  total_debt_balance: number;
  paid_count: number;
  total_count: number;
}

export interface DailySnapshotDetail extends DailySnapshotListItem {
  payload: SnapshotPayload;
}

export interface NormalizedSnapshotRecord {
  snapshot_date: string;
  view_month: number;
  view_year: number;
  note: string | null;
  payload: SnapshotPayload;
  payload_json: string;
}

const MAX_PAYLOAD_BYTES = 512_000;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function round2(n: number): number {
  const normalized = Math.abs(n) < 0.00001 ? 0 : n;
  return Math.round(normalized * 100) / 100;
}

function toNum(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function toStr(val: unknown, fallback = '', maxLen = 200): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function toNullableStr(val: unknown, maxLen = 240): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : null;
}

export function isValidIsoDate(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  const match = ISO_DATE_RE.exec(val.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

function sanitizeAccount(raw: unknown, idx: number): SnapshotAccountItem {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const startingBalance = round2(toNum(r.startingBalance));
  const incomingTotal = round2(toNum(r.incomingTotal));
  const incomingReceived = round2(toNum(r.incomingReceived));
  const incomingPending = round2(Math.max(0, toNum(r.incomingPending, incomingTotal - incomingReceived)));
  const paidDeductions = round2(toNum(r.paidDeductions));
  const pendingDeductions = round2(toNum(r.pendingDeductions));
  return {
    id: toStr(r.id, `acct-${idx}`, 100),
    name: toStr(r.name, 'Account', 120),
    account_type: toStr(r.account_type, 'checking', 40),
    startingBalance,
    incomingTotal,
    incomingReceived,
    incomingPending,
    paidDeductions,
    pendingDeductions,
    currentSafeBalance: round2(toNum(r.currentSafeBalance, startingBalance + incomingReceived - paidDeductions)),
    projectedEndBalance: round2(
      toNum(r.projectedEndBalance, startingBalance + incomingTotal - paidDeductions - pendingDeductions)
    ),
    linkedCount: Math.max(0, Math.round(toNum(r.linkedCount))),
    visible: r.visible !== false,
  };
}

function sanitizeIncome(raw: unknown, idx: number): SnapshotIncomeItem {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const baseAmount = round2(toNum(r.baseAmount, toNum(r.amount)));
  return {
    id: toStr(r.id, `inc-${idx}`, 100),
    source_id: toNullableStr(r.source_id, 100),
    name: toStr(r.name, 'Inbound Deposit', 140),
    baseAmount,
    amount: round2(toNum(r.amount, baseAmount)),
    pay_date: toStr(r.pay_date, '', 32),
    frequency: toStr(r.frequency, 'monthly', 40),
    isPaid: Boolean(r.isPaid),
  };
}

function sanitizeBill(raw: unknown, idx: number): SnapshotBillItem {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const baseAmount = round2(toNum(r.baseAmount, toNum(r.amount)));
  return {
    id: toStr(r.id, `bill-${idx}`, 100),
    name: toStr(r.name, 'Bill', 160),
    category: toStr(r.category, 'General', 80),
    dueDay: Math.max(1, Math.min(31, Math.round(toNum(r.dueDay, 1)))),
    dueLabel: toStr(r.dueLabel, '', 32),
    accountId: toNullableStr(r.accountId, 100),
    accountName: toStr(r.accountName, 'Unassigned', 120),
    baseAmount,
    amount: round2(toNum(r.amount, baseAmount)),
    isPaid: Boolean(r.isPaid),
    isOverridden: Boolean(r.isOverridden),
    urgency: toStr(r.urgency, 'upcoming', 32),
  };
}

function sanitizeDebt(raw: unknown, idx: number): SnapshotDebtItem {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const baseAmount = round2(toNum(r.baseAmount, toNum(r.minimumPayment)));
  return {
    id: toStr(r.id, `debt-${idx}`, 100),
    name: toStr(r.name, 'Debt', 160),
    category: toStr(r.category, 'Debt', 80),
    dueDay: Math.max(1, Math.min(31, Math.round(toNum(r.dueDay, 1)))),
    dueLabel: toStr(r.dueLabel, '', 32),
    accountId: toNullableStr(r.accountId, 100),
    accountName: toStr(r.accountName, 'Unassigned', 120),
    baseAmount,
    amount: round2(toNum(r.amount, baseAmount)),
    isPaid: Boolean(r.isPaid),
    isOverridden: Boolean(r.isOverridden),
    urgency: toStr(r.urgency, 'upcoming', 32),
    debtBalance: round2(toNum(r.debtBalance)),
    interestRate: round2(toNum(r.interestRate)),
    minimumPayment: round2(toNum(r.minimumPayment)),
    dueImmediately: round2(toNum(r.dueImmediately)),
    calculatedPayment: round2(toNum(r.calculatedPayment)),
    paymentStrategy: toStr(r.paymentStrategy, 'minimum', 40),
    activeTier: toStr(r.activeTier, 'min', 40),
  };
}

function sanitizeAdhoc(raw: unknown, idx: number): SnapshotAdhocItem {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    id: toStr(r.id, `adhoc-${idx}`, 100),
    name: toStr(r.name, 'Ad-hoc Item', 160),
    amount: round2(toNum(r.amount)),
    isPaid: Boolean(r.isPaid),
  };
}

export function validateAndNormalizeSnapshotInput(
  body: unknown
): { ok: true; data: NormalizedSnapshotRecord } | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Snapshot request body must be a JSON object.' };
  }

  const record = body as Record<string, unknown>;
  const viewMonth = Number(record.view_month);
  const viewYear = Number(record.view_year);

  if (!Number.isInteger(viewMonth) || viewMonth < 1 || viewMonth > 12) {
    return { ok: false, error: 'view_month must be an integer between 1 and 12.' };
  }
  if (!Number.isInteger(viewYear) || viewYear < 2000 || viewYear > 2100) {
    return { ok: false, error: 'view_year must be an integer between 2000 and 2100.' };
  }

  const snapshotDate = isValidIsoDate(record.snapshot_date)
    ? record.snapshot_date.trim()
    : new Date().toISOString().slice(0, 10);

  const note = toNullableStr(record.note, 240);

  const rawPayload = record.payload;
  if (!rawPayload || typeof rawPayload !== 'object' || Array.isArray(rawPayload)) {
    return { ok: false, error: 'Snapshot payload object is required.' };
  }
  const p = rawPayload as Record<string, unknown>;

  const accounts = Array.isArray(p.accounts) ? p.accounts.map(sanitizeAccount) : [];
  const incomeItems = Array.isArray(p.income_items) ? p.income_items.map(sanitizeIncome) : [];
  const bills = Array.isArray(p.bills) ? p.bills.map(sanitizeBill) : [];
  const debts = Array.isArray(p.debts) ? p.debts.map(sanitizeDebt) : [];
  const adhocItems = Array.isArray(p.adhoc_items) ? p.adhoc_items.map(sanitizeAdhoc) : [];

  const rawPlan = p.committed_plan;
  let committedPlan: SnapshotCommittedPlan | null = null;
  if (rawPlan && typeof rawPlan === 'object' && !Array.isArray(rawPlan)) {
    const rp = rawPlan as Record<string, unknown>;
    const targetRaw = rp.target_months != null ? Number(rp.target_months) : null;
    committedPlan = {
      strategy: toStr(rp.strategy, 'snowball', 32),
      extra_payment: round2(toNum(rp.extra_payment)),
      target_months: targetRaw !== null && Number.isFinite(targetRaw) ? Math.round(targetRaw) : null,
    };
  }

  // Recompute authoritative summary totals directly from validated snapshot arrays.
  const startingBalance = round2(accounts.reduce((s, a) => s + a.startingBalance, 0));
  const totalIncome = round2(incomeItems.reduce((s, i) => s + i.amount, 0));
  const incomeReceived = round2(incomeItems.filter((i) => i.isPaid).reduce((s, i) => s + i.amount, 0));
  const pendingIncomeCount = incomeItems.filter((i) => !i.isPaid).length;

  const totalExpenses = round2(bills.reduce((s, b) => s + b.amount, 0));
  const expensesPaid = round2(bills.filter((b) => b.isPaid).reduce((s, b) => s + b.amount, 0));
  const unpaidExpensesCount = bills.filter((b) => !b.isPaid).length;

  const totalDebtPayments = round2(debts.reduce((s, d) => s + d.amount, 0));
  const debtsPaid = round2(debts.filter((d) => d.isPaid).reduce((s, d) => s + d.amount, 0));
  const unpaidDebtsCount = debts.filter((d) => !d.isPaid).length;
  const totalDebtBalance = round2(debts.reduce((s, d) => s + d.debtBalance, 0));

  const totalAdhoc = round2(adhocItems.reduce((s, a) => s + a.amount, 0));
  const adhocSpent = round2(adhocItems.filter((a) => a.isPaid).reduce((s, a) => s + a.amount, 0));

  const totalObligations = round2(totalExpenses + totalDebtPayments);
  const totalPaidObligations = round2(expensesPaid + debtsPaid);
  const totalRemainingObligations = round2(totalObligations - totalPaidObligations);
  const totalObligationCount = bills.length + debts.length;
  const paidObligationCount = bills.filter((b) => b.isPaid).length + debts.filter((d) => d.isPaid).length;
  const dueObligationCount = totalObligationCount - paidObligationCount;

  const currentLiquidSafe = round2(startingBalance + incomeReceived - expensesPaid - debtsPaid - adhocSpent);
  const monthEndProjected = round2(
    startingBalance + totalIncome - totalExpenses - totalDebtPayments - totalAdhoc
  );

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const fallbackLabel = `${monthNames[viewMonth - 1]} ${viewYear}`;

  const payload: SnapshotPayload = {
    version: 1,
    month_label: toStr(p.month_label, fallbackLabel, 64) || fallbackLabel,
    committed_plan: committedPlan,
    summary: {
      startingBalance,
      totalIncome,
      incomeReceived,
      pendingIncomeCount,
      totalExpenses,
      expensesPaid,
      unpaidExpensesCount,
      totalDebtPayments,
      debtsPaid,
      unpaidDebtsCount,
      totalAdhoc,
      adhocSpent,
      totalObligations,
      totalPaidObligations,
      totalRemainingObligations,
      totalObligationCount,
      paidObligationCount,
      dueObligationCount,
      currentLiquidSafe,
      monthEndProjected,
      totalDebtBalance,
    },
    accounts,
    income_items: incomeItems,
    bills,
    debts,
    adhoc_items: adhocItems,
  };

  const payloadJson = JSON.stringify(payload);
  if (payloadJson.length > MAX_PAYLOAD_BYTES) {
    return { ok: false, error: 'Snapshot payload exceeds maximum allowed size.' };
  }

  return {
    ok: true,
    data: {
      snapshot_date: snapshotDate,
      view_month: viewMonth,
      view_year: viewYear,
      note,
      payload,
      payload_json: payloadJson,
    },
  };
}

export function mapSnapshotListRow(row: Record<string, unknown>): DailySnapshotListItem {
  const capturedRaw = row.captured_at;
  const capturedAt =
    capturedRaw instanceof Date ? capturedRaw.toISOString() : String(capturedRaw ?? '');

  return {
    id: String(row.id),
    snapshot_date: String(row.snapshot_date),
    captured_at: capturedAt,
    view_month: Math.round(toNum(row.view_month, 1)),
    view_year: Math.round(toNum(row.view_year, 2026)),
    note: row.note != null && String(row.note).length > 0 ? String(row.note) : null,
    current_safe_cash: round2(toNum(row.current_safe_cash)),
    month_end_projected: round2(toNum(row.month_end_projected)),
    total_balance: round2(toNum(row.total_balance)),
    total_income: round2(toNum(row.total_income)),
    income_received: round2(toNum(row.income_received)),
    total_expenses: round2(toNum(row.total_expenses)),
    expenses_paid: round2(toNum(row.expenses_paid)),
    total_debt_payments: round2(toNum(row.total_debt_payments)),
    debts_paid: round2(toNum(row.debts_paid)),
    total_debt_balance: round2(toNum(row.total_debt_balance)),
    paid_count: Math.round(toNum(row.paid_count)),
    total_count: Math.round(toNum(row.total_count)),
  };
}

export function mapSnapshotDetailRow(row: Record<string, unknown>): DailySnapshotDetail {
  const base = mapSnapshotListRow(row);
  let parsed: SnapshotPayload;
  try {
    parsed = JSON.parse(String(row.payload_json || '{}')) as SnapshotPayload;
  } catch {
    parsed = {
      version: 1,
      month_label: `${base.view_month}/${base.view_year}`,
      committed_plan: null,
      summary: {
        startingBalance: base.total_balance,
        totalIncome: base.total_income,
        incomeReceived: base.income_received,
        pendingIncomeCount: 0,
        totalExpenses: base.total_expenses,
        expensesPaid: base.expenses_paid,
        unpaidExpensesCount: 0,
        totalDebtPayments: base.total_debt_payments,
        debtsPaid: base.debts_paid,
        unpaidDebtsCount: 0,
        totalAdhoc: 0,
        adhocSpent: 0,
        totalObligations: round2(base.total_expenses + base.total_debt_payments),
        totalPaidObligations: round2(base.expenses_paid + base.debts_paid),
        totalRemainingObligations: round2(
          base.total_expenses + base.total_debt_payments - base.expenses_paid - base.debts_paid
        ),
        totalObligationCount: base.total_count,
        paidObligationCount: base.paid_count,
        dueObligationCount: Math.max(0, base.total_count - base.paid_count),
        currentLiquidSafe: base.current_safe_cash,
        monthEndProjected: base.month_end_projected,
        totalDebtBalance: base.total_debt_balance,
      },
      accounts: [],
      income_items: [],
      bills: [],
      debts: [],
      adhoc_items: [],
    };
  }
  return {
    ...base,
    payload: parsed,
  };
}
