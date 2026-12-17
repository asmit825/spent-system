// Shared domain types, constants, CSV helpers, and currency formatters for the Debts workspace.

export interface Debt {
  id: string;
  name: string;
  debt_type: string;
  balance: number;
  interest_rate: number;
  minimum_payment: number;
  due_day_of_month: number | null;
  amount_due_immediately: number;
  payment_strategy: 'minimum' | 'due_now' | 'payoff_plan';
  debt_quality: 'good' | 'bad' | 'neutral';
  calculated_payment?: number;
  url: string | null;
}

export interface BonusPlanAllocation {
  reference_id: string;
  amount: number;
}

export interface BonusPlanResult {
  id: string;
  total_amount: number;
  strategy: 'snowball' | 'avalanche';
  notes: string | null;
  allocations: BonusPlanAllocation[];
}

export type VisibleRows = 5 | 10 | 'all';
export type WorkbenchView = 'queue' | 'curve' | 'matrix';
export type ScheduleHorizon = 12 | 24 | 120;

export interface CommittedPlan {
  id: string;
  strategy: 'snowball' | 'avalanche';
  extra_payment: number;
  target_months: number | null;
  excluded_debt_ids: string[];
  committed_at: string;
}

export interface DebtFormState {
  name: string;
  balance: string;
  interest_rate: string;
  minimum_payment: string;
  due_day_of_month: string;
  debt_type: string;
  amount_due_immediately: string;
  payment_strategy: string;
  url: string;
}

export const TIER_DOT_CONFIG = {
  good: {
    label: 'Good',
    dotColor: 'var(--as-status-success)',
  },
  bad: {
    label: 'Bad',
    dotColor: 'var(--as-status-error)',
  },
  neutral: {
    label: 'Neutral',
    dotColor: 'var(--as-status-warning)',
  },
};

export interface BonusFormState {
  total_amount: string;
  strategy: string;
  notes: string;
}

export interface DebtTableControls {
  data: Debt[];
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  sortKey: string | null;
  sortDirection: 'asc' | 'desc' | null;
  requestSort: (key: string) => void;
}

export const DEBT_TYPES = [
  { value: 'mortgage', label: 'Mortgage' },
  { value: 'car_loan', label: 'Car Loan' },
  { value: 'credit_card', label: 'Credit Card' },
  { value: 'personal_loan', label: 'Personal Loan' },
  { value: 'student_loan', label: 'Student Loan' },
  { value: 'medical', label: 'Medical' },
  { value: 'other', label: 'Other' },
];

export const PAYMENT_STRATEGIES = [
  { value: 'minimum', label: 'Minimum', color: 'var(--as-text-secondary)' },
  { value: 'due_now', label: 'Due Now', color: 'var(--as-status-error)' },
  { value: 'payoff_plan', label: 'Payoff Plan', color: 'var(--as-status-info)' },
];

export const INITIAL_DEBT_FORM: DebtFormState = {
  name: '',
  balance: '',
  interest_rate: '',
  minimum_payment: '',
  due_day_of_month: '',
  debt_type: 'credit_card',
  amount_due_immediately: '',
  payment_strategy: 'minimum',
  url: '',
};

export const fmt = (n: number | string) => {
  const parsed = typeof n === 'number' ? n : Number(n);
  const val = Number.isFinite(parsed) ? parsed : 0;
  const normalized = Math.abs(val) < 0.005 ? 0 : val;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(normalized);
};

export const fmtCompact = (n: number | string) => {
  const parsed = typeof n === 'number' ? n : Number(n);
  const val = Number.isFinite(parsed) ? parsed : 0;
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `$${(val / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `$${(val / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}k`;
  return `$${Math.round(val)}`;
};

export const parseCsvLine = (line: string): string[] => {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
};

export const escapeCsvField = (value: string) => `"${value.replace(/"/g, '""')}"`;

export const calcCreditCardMin = (balance: string | number, apr: string | number) => {
  const bal = parseFloat(String(balance)) || 0;
  const rate = parseFloat(String(apr)) || 0;
  if (bal <= 0) return 0;
  const monthlyInterest = (bal * (rate / 100)) / 12;
  const percentOfBalance = bal * 0.01;
  return Math.max(percentOfBalance + monthlyInterest, 25);
};

export const getDebtTypeLabel = (type: string) =>
  DEBT_TYPES.find((t) => t.value === type)?.label || 'Other';
