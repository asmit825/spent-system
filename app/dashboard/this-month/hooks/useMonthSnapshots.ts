// Client hook for listing, capturing, inspecting, annotating, and deleting manual This Month snapshots.
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import type {
  DailySnapshotDetail,
  DailySnapshotListItem,
  SnapshotAccountItem,
  SnapshotAdhocItem,
  SnapshotBillItem,
  SnapshotDebtItem,
  SnapshotIncomeItem,
} from '@/app/lib/snapshots';
import { MONTH_NAMES, fmtFull } from './useSandboxMonth';
import type { computeSandboxMetrics } from './sandboxMetrics';

type SandboxState = ReturnType<typeof import('./useSandboxMonth').useSandboxMonth>;
type SandboxMetrics = NonNullable<ReturnType<typeof computeSandboxMetrics>>;

export function getLocalIsoDate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatSnapshotDateLabel(isoDate: string): string {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatSnapshotTimeLabel(capturedAt: string): string {
  if (!capturedAt) return '';
  const d = new Date(capturedAt);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

function buildSnapshotPayload(state: SandboxState, metrics: SandboxMetrics) {
  const accounts: SnapshotAccountItem[] = metrics.accountsWithMetrics.map((a) => ({
    id: a.id,
    name: a.name,
    account_type: a.account_type,
    startingBalance: a.startingBalance,
    incomingTotal: a.incomingTotal,
    incomingReceived: a.incomingReceived,
    incomingPending: a.incomingPending,
    paidDeductions: a.paidDeductions,
    pendingDeductions: a.pendingDeductions,
    currentSafeBalance: a.currentSafeBalance,
    projectedEndBalance: a.projectedEndBalance,
    linkedCount: a.linkedCount,
    visible: a.visible,
  }));

  const incomeItems: SnapshotIncomeItem[] = (state.data?.income_items || []).map(
    (inc: Record<string, unknown>) => {
      const id = String(inc.id ?? '');
      return {
        id,
        source_id: inc.source_id ? String(inc.source_id) : null,
        name: String(inc.name ?? 'Inbound Deposit'),
        baseAmount: Number(inc.amount ?? 0),
        amount: Number(state.getIncomeAmount(inc) ?? 0),
        pay_date: String(inc.pay_date ?? ''),
        frequency: String(inc.frequency ?? 'monthly'),
        isPaid: Boolean(state.paidIncome[id]),
      };
    }
  );

  const bills: SnapshotBillItem[] = state.unifiedObligations
    .filter((o) => o.type === 'expense')
    .map((o) => ({
      id: o.id,
      name: o.name,
      category: o.category,
      dueDay: o.dueDay,
      dueLabel: o.dueLabel,
      accountId: o.accountId,
      accountName: o.accountName,
      baseAmount: o.baseAmount,
      amount: o.amount,
      isPaid: o.isPaid,
      isOverridden: o.isOverridden,
      urgency: o.urgency,
    }));

  const debts: SnapshotDebtItem[] = state.unifiedObligations
    .filter((o) => o.type === 'debt')
    .map((o) => ({
      id: o.id,
      name: o.name,
      category: o.category,
      dueDay: o.dueDay,
      dueLabel: o.dueLabel,
      accountId: o.accountId,
      accountName: o.accountName,
      baseAmount: o.baseAmount,
      amount: o.amount,
      isPaid: o.isPaid,
      isOverridden: o.isOverridden,
      urgency: o.urgency,
      debtBalance: Number(o.debtBalance ?? 0),
      interestRate: Number(o.interestRate ?? 0),
      minimumPayment: Number(o.minimumPayment ?? 0),
      dueImmediately: Number(o.dueImmediately ?? 0),
      calculatedPayment: Number(o.calculatedPayment ?? 0),
      paymentStrategy: String(o.paymentStrategy ?? 'minimum'),
      activeTier: String(o.activeTier ?? 'min'),
    }));

  const adhocItems: SnapshotAdhocItem[] = (state.adhocItems || []).map(
    (a: Record<string, unknown>) => {
      const id = String(a.id ?? '');
      return {
        id,
        name: String(a.name ?? 'Ad-hoc Item'),
        amount: Number(a.amount_override ?? 0),
        isPaid: Boolean(state.paidAdhoc[id]),
      };
    }
  );

  const committedPlan = state.committedPlan
    ? {
        strategy: String(state.committedPlan.strategy || 'snowball'),
        extra_payment: Number(state.committedPlan.extra_payment || 0),
        target_months:
          state.committedPlan.target_months != null
            ? Number(state.committedPlan.target_months)
            : null,
      }
    : null;

  return {
    snapshot_date: getLocalIsoDate(),
    view_month: state.viewMonth,
    view_year: state.viewYear,
    payload: {
      version: 1,
      month_label: `${MONTH_NAMES[state.viewMonth - 1]} ${state.viewYear}`,
      committed_plan: committedPlan,
      accounts,
      income_items: incomeItems,
      bills,
      debts,
      adhoc_items: adhocItems,
    },
  };
}

interface UseMonthSnapshotsOptions {
  disabled: boolean;
  showToast: (msg: string) => void;
}

export function useMonthSnapshots({ disabled, showToast }: UseMonthSnapshotsOptions) {
  const [snapshots, setSnapshots] = useState<DailySnapshotListItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<DailySnapshotDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [justCaptured, setJustCaptured] = useState(false);

  const detailCacheRef = useRef<Map<string, DailySnapshotDetail>>(new Map());
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const snapshotsRef = useRef<DailySnapshotListItem[]>([]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    snapshotsRef.current = snapshots;
  }, [snapshots]);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    };
  }, []);

  const selectSnapshot = useCallback(async (id: string) => {
    setSelectedId(id);
    setDetailError(null);

    const cached = detailCacheRef.current.get(id);
    if (cached) {
      setSelectedDetail(cached);
      setLoadingDetail(false);
      return;
    }

    setLoadingDetail(true);
    try {
      const detail = await axios
        .get<DailySnapshotDetail>(`/api/snapshots/${id}`)
        .then((r) => r.data);
      detailCacheRef.current.set(id, detail);
      setSelectedDetail(detail);
    } catch {
      setDetailError('Unable to load snapshot details. Please retry.');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  const closeSnapshot = useCallback(() => {
    setSelectedId(null);
    setSelectedDetail(null);
    setDetailError(null);
  }, []);

  const loadList = useCallback(async () => {
    if (disabled) return;
    setLoadingList(true);
    setListError(null);
    try {
      const list = await axios.get<DailySnapshotListItem[]>('/api/snapshots').then((r) => r.data);
      setSnapshots(list);
      const currentId = selectedIdRef.current;
      if (currentId && !list.some((s) => s.id === currentId)) {
        setSelectedId(null);
        setSelectedDetail(null);
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        setListError('Sign in to view historical snapshots.');
      } else {
        setListError('Unable to load historical snapshots. Check your connection and retry.');
      }
    } finally {
      setLoadingList(false);
    }
  }, [disabled]);

  useEffect(() => {
    if (disabled) return;
    let active = true;
    axios
      .get<DailySnapshotListItem[]>('/api/snapshots')
      .then((r) => {
        if (!active) return;
        setSnapshots(r.data);
        setListError(null);
      })
      .catch((err) => {
        if (!active) return;
        if (axios.isAxiosError(err) && err.response?.status === 401) {
          setListError('Sign in to view historical snapshots.');
        } else {
          setListError('Unable to load historical snapshots. Check your connection and retry.');
        }
      });
    return () => {
      active = false;
    };
  }, [disabled]);

  const captureSnapshot = useCallback(
    async (state: SandboxState, metrics: SandboxMetrics) => {
      if (capturing) return;
      if (disabled) {
        showToast('Snapshots are disabled in demo sandbox mode.');
        return;
      }

      setCapturing(true);
      try {
        const requestBody = buildSnapshotPayload(state, metrics);
        const created = await axios
          .post<DailySnapshotDetail>('/api/snapshots', requestBody)
          .then((r) => r.data);

        detailCacheRef.current.set(created.id, created);
        const listEntry: DailySnapshotListItem = {
          id: created.id,
          snapshot_date: created.snapshot_date,
          captured_at: created.captured_at,
          view_month: created.view_month,
          view_year: created.view_year,
          note: created.note,
          current_safe_cash: created.current_safe_cash,
          month_end_projected: created.month_end_projected,
          total_balance: created.total_balance,
          total_income: created.total_income,
          income_received: created.income_received,
          total_expenses: created.total_expenses,
          expenses_paid: created.expenses_paid,
          total_debt_payments: created.total_debt_payments,
          debts_paid: created.debts_paid,
          total_debt_balance: created.total_debt_balance,
          paid_count: created.paid_count,
          total_count: created.total_count,
        };

        setSnapshots((prev) => [listEntry, ...prev]);
        setJustCaptured(true);
        if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
        savedTimerRef.current = setTimeout(() => setJustCaptured(false), 1800);

        showToast(
          `Captured snapshot for ${formatSnapshotDateLabel(created.snapshot_date)} (${created.paid_count}/${created.total_count} cleared, ${fmtFull(created.current_safe_cash)} safe).`
        );
      } catch {
        showToast('Unable to save snapshot. Check your connection and try again.');
      } finally {
        setCapturing(false);
      }
    },
    [capturing, disabled, showToast]
  );

  const updateNote = useCallback(
    async (id: string, note: string) => {
      try {
        const updated = await axios
          .patch<DailySnapshotListItem>(`/api/snapshots/${id}`, { note })
          .then((r) => r.data);

        setSnapshots((prev) => prev.map((s) => (s.id === id ? updated : s)));
        const cached = detailCacheRef.current.get(id);
        if (cached) {
          const nextDetail = { ...cached, note: updated.note };
          detailCacheRef.current.set(id, nextDetail);
          setSelectedDetail((curr) => (curr?.id === id ? nextDetail : curr));
        }
        showToast(updated.note ? 'Saved snapshot note.' : 'Cleared snapshot note.');
      } catch {
        showToast('Unable to save snapshot note.');
      }
    },
    [showToast]
  );

  const deleteSnapshot = useCallback(
    async (id: string) => {
      try {
        await axios.delete(`/api/snapshots/${id}`);
        detailCacheRef.current.delete(id);
        const remaining = snapshotsRef.current.filter((s) => s.id !== id);
        setSnapshots(remaining);
        if (selectedIdRef.current === id) {
          setSelectedId(null);
          setSelectedDetail(null);
        }
        showToast('Deleted historical snapshot.');
      } catch {
        showToast('Unable to delete snapshot. Please try again.');
      }
    },
    [showToast]
  );

  const todayIso = getLocalIsoDate();
  const latestToday = snapshots.find((s) => s.snapshot_date === todayIso) || null;
  const lastCapturedTodayLabel = latestToday
    ? formatSnapshotTimeLabel(latestToday.captured_at)
    : null;

  return {
    snapshots,
    loadingList,
    listError,
    selectedId,
    selectedDetail,
    loadingDetail,
    detailError,
    capturing,
    justCaptured,
    lastCapturedTodayLabel,
    loadList,
    selectSnapshot,
    closeSnapshot,
    captureSnapshot,
    updateNote,
    deleteSnapshot,
  };
}
