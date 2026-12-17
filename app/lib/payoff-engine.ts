// Pure cascading rollover debt payoff simulation engine and negative-amortization diagnostics.

export type PayoffStrategy = 'snowball' | 'avalanche';

export interface PayoffDebtInput {
  id: string;
  name: string;
  balance: number;
  interest_rate: number;
  minimum_payment: number;
}

export interface DebtDiagnostics {
  monthly_interest: number;
  is_negative_amortization: boolean;
  shortfall: number;
}

export interface PayoffScheduleOptions {
  strategy: PayoffStrategy;
  extraPayment?: number;
  targetMonths?: number | null;
  excludeIds?: string[];
  anchorDate?: Date;
}

export interface PayoffDebtSummary {
  debt_id: string;
  debt_name: string;
  starting_balance: number;
  interest_rate: number;
  required_payment: number;
  months_to_payoff: number;
  total_interest: number;
  payoff_label: string;
  order: number;
  monthly_interest: number;
  is_negative_amortization: boolean;
  shortfall: number;
  hit_cap: boolean;
}

export interface PayoffScheduleCell {
  pay: number;
  remaining: number;
  interest: number;
  paid_off: boolean;
}

export interface PayoffScheduleMonth {
  month: number;
  label: string;
  is_current: boolean;
  total: number;
  remaining_total: number;
  cumulative_interest: number;
  payments: Record<string, PayoffScheduleCell>;
}

export interface PayoffScheduleResponse {
  strategy: PayoffStrategy;
  total_months: number;
  total_interest_paid: number;
  total_budget: number;
  hit_cap: boolean;
  debts_order: PayoffDebtSummary[];
  schedule: PayoffScheduleMonth[];
}

const MAX_SIMULATION_MONTHS = 600;
const SCHEDULE_HORIZON_MONTHS = 120;
const BALANCE_EPSILON = 0.01;

function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value * 100) / 100;
  return Math.abs(rounded) < 0.005 ? 0 : rounded;
}

function formatMonthLabel(anchor: Date, monthOffset: number): string {
  const date = new Date(anchor.getFullYear(), anchor.getMonth() + monthOffset, 1);
  return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

export function diagnoseDebt(debt: Pick<PayoffDebtInput, 'balance' | 'interest_rate' | 'minimum_payment'>): DebtDiagnostics {
  const balance = Math.max(0, Number(debt.balance) || 0);
  const apr = Math.max(0, Number(debt.interest_rate) || 0);
  const minPayment = Math.max(0, Number(debt.minimum_payment) || 0);
  const rawMonthlyInterest = (balance * (apr / 100)) / 12;
  const isNegativeAmortization =
    balance > BALANCE_EPSILON && rawMonthlyInterest > 0 && minPayment <= rawMonthlyInterest;
  const rawShortfall = isNegativeAmortization
    ? Math.max(0.01, rawMonthlyInterest - minPayment + 0.01)
    : 0;

  return {
    monthly_interest: round2(rawMonthlyInterest),
    is_negative_amortization: isNegativeAmortization,
    shortfall: round2(rawShortfall),
  };
}

export function computeTargetPayment(balance: number, apr: number, targetMonths: number): number {
  if (!Number.isFinite(balance) || balance <= 0) return 0;
  if (!Number.isFinite(targetMonths) || targetMonths <= 0) return balance;
  const months = Math.max(1, Math.floor(targetMonths));
  const monthlyRate = Math.max(0, apr) / 100 / 12;
  if (monthlyRate <= 0) {
    return balance / months;
  }
  const factor = Math.pow(1 + monthlyRate, months);
  if (!Number.isFinite(factor) || factor <= 1) {
    return balance / months;
  }
  return (balance * (monthlyRate * factor)) / (factor - 1);
}

export function sortDebtsByStrategy<T extends PayoffDebtInput>(
  debts: readonly T[],
  strategy: PayoffStrategy
): T[] {
  return [...debts].sort((a, b) => {
    const aBal = Number(a.balance) || 0;
    const bBal = Number(b.balance) || 0;
    const aApr = Number(a.interest_rate) || 0;
    const bApr = Number(b.interest_rate) || 0;
    if (strategy === 'avalanche') {
      return bApr - aApr || aBal - bBal || a.name.localeCompare(b.name);
    }
    return aBal - bBal || bApr - aApr || a.name.localeCompare(b.name);
  });
}

export function simulatePayoffPlan(
  rawDebts: readonly PayoffDebtInput[],
  options: PayoffScheduleOptions
): PayoffScheduleResponse {
  const strategy: PayoffStrategy = options.strategy === 'avalanche' ? 'avalanche' : 'snowball';
  const extraPayment = Math.max(0, Number(options.extraPayment) || 0);
  const targetMonths =
    options.targetMonths && Number.isFinite(options.targetMonths) && options.targetMonths > 0
      ? Math.min(MAX_SIMULATION_MONTHS, Math.floor(options.targetMonths))
      : null;
  const excludeSet = new Set((options.excludeIds || []).map((id) => id.trim()).filter(Boolean));
  const anchorDate = options.anchorDate ? new Date(options.anchorDate) : new Date();

  const activeInputs = sortDebtsByStrategy(
    rawDebts.filter((d) => !excludeSet.has(d.id) && (Number(d.balance) || 0) > BALANCE_EPSILON),
    strategy
  );

  if (activeInputs.length === 0) {
    return {
      strategy,
      total_months: 0,
      total_interest_paid: 0,
      total_budget: 0,
      hit_cap: false,
      debts_order: [],
      schedule: [],
    };
  }

  const states = activeInputs.map((d, index) => {
    const startingBalance = Math.max(0, Number(d.balance) || 0);
    const apr = Math.max(0, Number(d.interest_rate) || 0);
    const minPayment = Math.max(0, Number(d.minimum_payment) || 0);
    const monthlyRate = apr / 100 / 12;
    const rawRequired = targetMonths
      ? Math.min(
          Math.ceil(Math.max(computeTargetPayment(startingBalance, apr, targetMonths), minPayment) * 100) / 100,
          round2(startingBalance + startingBalance * monthlyRate)
        )
      : round2(minPayment);
    const diag = diagnoseDebt({
      balance: startingBalance,
      interest_rate: apr,
      minimum_payment: minPayment,
    });

    return {
      id: d.id,
      name: d.name,
      startingBalance,
      apr,
      monthlyRate,
      requiredPayment: rawRequired,
      balance: startingBalance,
      totalInterestRaw: 0,
      monthsToPayoff: 0,
      paidOffRecorded: false,
      hitCap: false,
      order: index + 1,
      diagnostics: diag,
    };
  });

  const totalBudget = round2(
    states.reduce((sum, s) => sum + s.requiredPayment, 0) + extraPayment
  );

  const schedule: PayoffScheduleMonth[] = [];
  let cumulativeInterestRaw = 0;
  let monthsElapsed = 0;

  for (let m = 0; m < MAX_SIMULATION_MONTHS; m++) {
    monthsElapsed = m + 1;
    let remainingBudget = totalBudget;

    const monthCells: Record<string, { pay: number; interest: number; activeAtStart: boolean }> = {};

    for (const s of states) {
      if (s.balance <= BALANCE_EPSILON) {
        monthCells[s.id] = { pay: 0, interest: 0, activeAtStart: false };
        continue;
      }
      const interest = s.balance * s.monthlyRate;
      const minDue = Math.min(s.requiredPayment, s.balance + interest, remainingBudget);
      monthCells[s.id] = { pay: minDue, interest, activeAtStart: true };
      remainingBudget = Math.max(0, remainingBudget - minDue);
    }

    // Cascade all remaining surplus/rollover across priority order without stopping after the first debt.
    for (const s of states) {
      if (s.balance <= BALANCE_EPSILON || remainingBudget <= 0.005) continue;
      const cell = monthCells[s.id];
      const dueRemaining = Math.max(0, s.balance + cell.interest - cell.pay);
      if (dueRemaining <= 0.005) continue;
      const applied = Math.min(remainingBudget, dueRemaining);
      if (applied > 0.001) {
        cell.pay += applied;
        remainingBudget = Math.max(0, remainingBudget - applied);
      }
    }

    let monthTotalPay = 0;
    let monthRemainingTotal = 0;
    const formattedPayments: Record<string, PayoffScheduleCell> = {};

    for (const s of states) {
      const cell = monthCells[s.id];
      if (!cell.activeAtStart) {
        formattedPayments[s.id] = {
          pay: 0,
          remaining: 0,
          interest: 0,
          paid_off: true,
        };
        continue;
      }

      const nextBalance = Math.max(0, s.balance + cell.interest - cell.pay);
      s.balance = nextBalance <= BALANCE_EPSILON ? 0 : nextBalance;
      s.totalInterestRaw += cell.interest;
      cumulativeInterestRaw += cell.interest;

      const isPaidOff = s.balance <= BALANCE_EPSILON;
      if (isPaidOff && !s.paidOffRecorded) {
        s.monthsToPayoff = monthsElapsed;
        s.paidOffRecorded = true;
      }

      monthTotalPay += cell.pay;
      monthRemainingTotal += s.balance;

      formattedPayments[s.id] = {
        pay: round2(cell.pay),
        remaining: round2(s.balance),
        interest: round2(cell.interest),
        paid_off: isPaidOff,
      };
    }

    if (m < SCHEDULE_HORIZON_MONTHS) {
      schedule.push({
        month: m,
        label: formatMonthLabel(anchorDate, m),
        is_current: m === 0,
        total: round2(monthTotalPay),
        remaining_total: round2(monthRemainingTotal),
        cumulative_interest: round2(cumulativeInterestRaw),
        payments: formattedPayments,
      });
    }

    if (states.every((s) => s.balance <= BALANCE_EPSILON)) {
      break;
    }
  }

  let anyHitCap = false;
  const debtsOrder: PayoffDebtSummary[] = states.map((s) => {
    if (!s.paidOffRecorded && s.balance > BALANCE_EPSILON) {
      s.monthsToPayoff = MAX_SIMULATION_MONTHS;
      s.hitCap = true;
      anyHitCap = true;
    }
    return {
      debt_id: s.id,
      debt_name: s.name,
      starting_balance: round2(s.startingBalance),
      interest_rate: round2(s.apr),
      required_payment: round2(s.requiredPayment),
      months_to_payoff: s.monthsToPayoff,
      total_interest: round2(s.totalInterestRaw),
      payoff_label: formatMonthLabel(anchorDate, s.monthsToPayoff),
      order: s.order,
      monthly_interest: s.diagnostics.monthly_interest,
      is_negative_amortization: s.diagnostics.is_negative_amortization,
      shortfall: s.diagnostics.shortfall,
      hit_cap: s.hitCap,
    };
  });

  const totalMonths = anyHitCap
    ? MAX_SIMULATION_MONTHS
    : Math.max(...debtsOrder.map((d) => d.months_to_payoff), 0);

  return {
    strategy,
    total_months: totalMonths,
    total_interest_paid: round2(cumulativeInterestRaw),
    total_budget: totalBudget,
    hit_cap: anyHitCap,
    debts_order: debtsOrder,
    schedule,
  };
}
