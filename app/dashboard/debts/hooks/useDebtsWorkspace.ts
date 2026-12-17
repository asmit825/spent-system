// State management, table filtering/sorting, and API persistence hook for the Debts workspace.

import { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import type { PayoffScheduleResponse, PayoffStrategy } from '@/app/lib/payoff-engine';
import useTable from '../../hooks/useTable';
import {
  Debt,
  BonusPlanResult,
  CommittedPlan,
  DebtFormState,
  BonusFormState,
  VisibleRows,
  DEBT_TYPES,
  PAYMENT_STRATEGIES,
  INITIAL_DEBT_FORM,
  parseCsvLine,
  escapeCsvField,
  calcCreditCardMin,
} from '../types';

export function useDebtsWorkspace() {
  const [debts, setDebts] = useState<Debt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);
  const [visibleRows, setVisibleRows] = useState<VisibleRows>(5);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingCsv, setUploadingCsv] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showBonusModal, setShowBonusModal] = useState(false);
  const [form, setForm] = useState<DebtFormState>(INITIAL_DEBT_FORM);
  const [bonusForm, setBonusForm] = useState<BonusFormState>({
    total_amount: '',
    strategy: 'snowball',
    notes: '',
  });
  const [payoff, setPayoff] = useState<PayoffScheduleResponse | null>(null);
  const [strategy, setStrategy] = useState<PayoffStrategy>('snowball');
  const [bonusPlan, setBonusPlan] = useState<BonusPlanResult | null>(null);
  const [excludedDebtIds, setExcludedDebtIds] = useState<string[]>([]);
  const [showPayoffConfig, setShowPayoffConfig] = useState(false);
  const [targetMonths, setTargetMonths] = useState('');
  const [committedPlan, setCommittedPlan] = useState<CommittedPlan | null>(null);
  const [committedExtra, setCommittedExtra] = useState(0);
  const [committedHydrated, setCommittedHydrated] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkModalDebt, setLinkModalDebt] = useState<Debt | null>(null);
  const [linkModalUrl, setLinkModalUrl] = useState('');
  const csvInputRef = useRef<HTMLInputElement>(null);
  const hydratedRef = useRef(false);

  const allDebtsTable = useTable<Debt>(debts, {
    searchKeys: ['name', 'debt_type', 'debt_quality', 'payment_strategy', 'url'],
    sortExtractors: {
      balance: (item) => Number(item.balance),
      interest_rate: (item) => Number(item.interest_rate),
      minimum_payment: (item) => Number(item.minimum_payment),
      amount_due_immediately: (item) => Number(item.amount_due_immediately) || 0,
      monthly_interest: (item) => (Number(item.balance) * Number(item.interest_rate)) / 100 / 12,
      calculated_payment: (item) => Number(item.calculated_payment) || 0,
    },
    defaultSort: { key: 'name', direction: 'asc' },
  });

  const payoffConfigTable = useTable<Debt>(debts, {
    searchKeys: ['name', 'debt_type'],
    sortExtractors: {
      balance: (item) => Number(item.balance),
      interest_rate: (item) => Number(item.interest_rate),
      minimum_payment: (item) => Number(item.minimum_payment),
    },
    defaultSort: { key: 'name', direction: 'asc' },
  });

  const load = useCallback(() => {
    return Promise.all([
      axios.get('/api/debts'),
      axios.get('/api/debts/payoff/committed').catch(() => ({ data: null })),
    ])
      .then(([debtsRes, committedRes]) => {
        setDebts(debtsRes.data);
        const committed = committedRes.data as CommittedPlan | null;
        setCommittedPlan(committed);
        if (!hydratedRef.current) {
          hydratedRef.current = true;
          if (committed) {
            setStrategy(committed.strategy === 'avalanche' ? 'avalanche' : 'snowball');
            setTargetMonths(committed.target_months ? String(committed.target_months) : '');
            setCommittedExtra(Number(committed.extra_payment) || 0);
            setExcludedDebtIds(
              Array.isArray(committed.excluded_debt_ids) ? committed.excluded_debt_ids : []
            );
          } else {
            setCommittedExtra(0);
          }
          setCommittedHydrated(true);
        }
        setError(null);
        setUnauthorized(false);
      })
      .catch((err) => {
        console.error(err);
        if (!hydratedRef.current) {
          hydratedRef.current = true;
          setCommittedHydrated(true);
        }
        if (axios.isAxiosError(err) && err.response?.status === 401) {
          setUnauthorized(true);
          setError(null);
        } else {
          setUnauthorized(false);
          setError('Unable to load debt records. Check your connection and try again.');
        }
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!showModal && !showBonusModal && !showPayoffConfig && !showLinkModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showLinkModal) {
          setShowLinkModal(false);
          setLinkModalDebt(null);
        } else if (showPayoffConfig) {
          setShowPayoffConfig(false);
        } else if (showBonusModal) {
          setShowBonusModal(false);
        } else if (showModal) {
          setShowModal(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showModal, showBonusModal, showPayoffConfig, showLinkModal]);

  useEffect(() => {
    if (!committedHydrated) return;
    let active = true;
    if (debts.length > 0) {
      const params: Record<string, string | number> = { strategy };
      if (excludedDebtIds.length > 0) {
        params.exclude_ids = excludedDebtIds.join(',');
      }
      if (targetMonths) {
        params.target_months = parseInt(targetMonths, 10);
      }
      if (committedExtra > 0) {
        params.extra_payment = committedExtra;
      }
      axios
        .get('/api/debts/payoff', { params })
        .then((r) => {
          if (active) {
            setPayoff(r.data);
            setError((prev) =>
              prev === 'Unable to calculate payoff schedule. Please try again.' ? null : prev
            );
          }
        })
        .catch((err) => {
          console.error(err);
          if (!active) return;
          if (axios.isAxiosError(err) && err.response?.status === 401) {
            setUnauthorized(true);
          } else {
            setError('Unable to calculate payoff schedule. Please try again.');
          }
        });
    } else {
      Promise.resolve().then(() => {
        if (active) setPayoff(null);
      });
    }
    return () => {
      active = false;
    };
  }, [committedHydrated, debts, strategy, excludedDebtIds, targetMonths, committedExtra]);

  const toggleDebtInPlan = (debtId: string) => {
    setExcludedDebtIds((prev) =>
      prev.includes(debtId) ? prev.filter((id) => id !== debtId) : [...prev, debtId]
    );
  };

  const updateForm = (updates: Partial<DebtFormState>) => {
    const next = { ...form, ...updates };
    if (
      next.debt_type === 'credit_card' &&
      (updates.balance !== undefined ||
        updates.interest_rate !== undefined ||
        updates.debt_type !== undefined)
    ) {
      const autoMin = calcCreditCardMin(next.balance, next.interest_rate);
      if (autoMin > 0) {
        next.minimum_payment = autoMin.toFixed(2);
      }
    }
    setForm(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await axios.post('/api/debts', {
        name: form.name,
        balance: parseFloat(form.balance),
        interest_rate: parseFloat(form.interest_rate) || 0,
        minimum_payment: parseFloat(form.minimum_payment),
        due_day_of_month: form.due_day_of_month ? parseInt(form.due_day_of_month, 10) : null,
        debt_type: form.debt_type,
        amount_due_immediately: form.amount_due_immediately
          ? parseFloat(form.amount_due_immediately)
          : 0,
        payment_strategy: form.payment_strategy || 'minimum',
        url: form.url || null,
      });
      setForm(INITIAL_DEBT_FORM);
      setShowModal(false);
      await load();
    } catch (err) {
      console.error(err);
      setError('Unable to save debt record. Check the fields and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const updateDebtItem = async (id: string, payload: Record<string, unknown>) => {
    setError(null);
    try {
      await axios.put(`/api/debts/${id}`, payload);
      await load();
    } catch (err) {
      console.error(err);
      setError('Unable to update debt record. Please try again.');
    }
  };

  const deleteDebtItem = async (id: string) => {
    setError(null);
    try {
      await axios.delete(`/api/debts/${id}`);
      await load();
    } catch (err) {
      console.error(err);
      setError('Unable to delete debt record. Please try again.');
    }
  };

  const openLinkModal = (debt: Debt) => {
    setLinkModalDebt(debt);
    setLinkModalUrl(debt.url || '');
    setShowLinkModal(true);
  };

  const handleLinkSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkModalDebt || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await axios.put(`/api/debts/${linkModalDebt.id}`, { url: linkModalUrl.trim() || null });
      setShowLinkModal(false);
      setLinkModalDebt(null);
      setLinkModalUrl('');
      await load();
    } catch (err) {
      console.error(err);
      setError('Unable to update website link. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBonusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const plan = await axios
        .post('/api/debts/bonus-plans', {
          total_amount: parseFloat(bonusForm.total_amount),
          strategy: bonusForm.strategy,
          notes: bonusForm.notes || null,
        })
        .then((r) => r.data);
      const result = await axios
        .post(`/api/debts/bonus-plans/${plan.id}/generate`)
        .then((r) => r.data);
      setBonusPlan(result);
      setShowBonusModal(false);
    } catch (err) {
      console.error(err);
      setError('Unable to generate bonus allocation plan. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const downloadTemplate = () => {
    const headers =
      'name,debt_type,balance,interest_rate,minimum_payment,amount_due_immediately,due_day_of_month,payment_strategy,url';
    const examples = [
      'Chase Sapphire,credit_card,5000,24.99,,500,15,due_now,https://www.chase.com',
      'Honda Civic,car_loan,18000,5.9,350,,1,minimum,https://www.honda.com',
      'Home Mortgage,mortgage,250000,3.5,1200,,1,minimum,',
      'Sallie Mae,student_loan,30000,4.5,280,,15,payoff_plan,',
      'Medical Bill,medical,2500,0,100,2500,,due_now,',
    ];
    const note =
      '# debt_type options: mortgage, car_loan, credit_card, personal_loan, student_loan, medical, other';
    const note2 = '# payment_strategy options: minimum, due_now, payoff_plan';
    const note3 = '# Leave minimum_payment blank for credit_card — it will be auto-calculated';
    const csv = [note, note2, note3, headers, ...examples].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'debt_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadExport = () => {
    const headers =
      'name,debt_type,balance,interest_rate,minimum_payment,amount_due_immediately,due_day_of_month,payment_strategy,calculated_payment,url';
    const rows = debts.map((d) =>
      [
        escapeCsvField(d.name),
        d.debt_type,
        d.balance,
        d.interest_rate,
        d.minimum_payment,
        d.amount_due_immediately || 0,
        d.due_day_of_month || '',
        d.payment_strategy,
        (Number(d.calculated_payment) || 0).toFixed(2),
        d.url ? escapeCsvField(d.url) : '',
      ].join(',')
    );
    const csv = [headers, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `debts_export_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCsv(true);
    setError(null);
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#'));
      if (lines.length < 2) return;
      const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
      const validTypes = DEBT_TYPES.map((t) => t.value);
      const validStrategies = PAYMENT_STRATEGIES.map((s) => s.value);
      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        if (cols.length < 3) continue;
        const row: Record<string, string> = {};
        headers.forEach((h, idx) => {
          row[h] = (cols[idx] || '').trim();
        });
        const debtType = validTypes.includes(row.debt_type) ? row.debt_type : 'other';
        const balance = parseFloat(row.balance) || 0;
        const apr = parseFloat(row.interest_rate) || 0;
        let minPayment = parseFloat(row.minimum_payment);
        if (isNaN(minPayment) || (debtType === 'credit_card' && !row.minimum_payment)) {
          minPayment = debtType === 'credit_card' ? calcCreditCardMin(balance, apr) : 0;
        }
        const str = validStrategies.includes(row.payment_strategy)
          ? row.payment_strategy
          : 'minimum';
        try {
          await axios.post('/api/debts', {
            name: row.name || `Debt ${i}`,
            debt_type: debtType,
            balance,
            interest_rate: apr,
            minimum_payment: minPayment,
            amount_due_immediately: parseFloat(row.amount_due_immediately) || 0,
            due_day_of_month: parseInt(row.due_day_of_month, 10) || null,
            payment_strategy: str,
            url: row.url || null,
          });
        } catch (err) {
          console.error('Row', i, err);
        }
      }
      e.target.value = '';
      await load();
    } catch (err) {
      console.error(err);
      setError('Unable to import CSV file. Verify column formatting and try again.');
    } finally {
      setUploadingCsv(false);
    }
  };

  const commitPlan = async () => {
    setCommitting(true);
    setError(null);
    try {
      const plan = await axios
        .post('/api/debts/payoff/commit', {
          strategy,
          extra_payment: committedExtra,
          target_months: targetMonths ? parseInt(targetMonths, 10) : null,
          excluded_debt_ids: excludedDebtIds.length ? excludedDebtIds : null,
        })
        .then((r) => r.data);
      setCommittedPlan(plan);
      setCommittedExtra(Number(plan?.extra_payment) || 0);
      localStorage.setItem('planCommittedAt', Date.now().toString());
      await load();
    } catch (e) {
      console.error(e);
      setError('Unable to commit payoff plan. Please try again.');
    } finally {
      setCommitting(false);
    }
  };

  const unlockPlan = async () => {
    setCommitting(true);
    setError(null);
    try {
      await axios.delete('/api/debts/payoff/committed');
      setCommittedPlan(null);
      setCommittedExtra(0);
      await load();
    } catch (e) {
      console.error(e);
      setError('Unable to unlock the committed payoff plan. Please try again.');
    } finally {
      setCommitting(false);
    }
  };

  const retryLoad = () => {
    setLoading(true);
    load();
  };

  const totalDebt = debts.reduce((s, d) => s + Number(d.balance), 0);
  const totalPayments = debts.reduce((s, d) => s + Number(d.minimum_payment), 0);
  const badDebt = debts
    .filter((d) => d.debt_quality === 'bad')
    .reduce((s, d) => s + Number(d.balance), 0);
  const totalDueNow = debts.reduce((s, d) => s + (Number(d.amount_due_immediately) || 0), 0);

  return {
    debts,
    loading,
    error,
    unauthorized,
    visibleRows,
    setVisibleRows,
    submitting,
    uploadingCsv,
    showModal,
    setShowModal,
    showBonusModal,
    setShowBonusModal,
    form,
    setForm,
    updateForm,
    bonusForm,
    setBonusForm,
    payoff,
    strategy,
    setStrategy,
    bonusPlan,
    setBonusPlan,
    excludedDebtIds,
    setExcludedDebtIds,
    showPayoffConfig,
    setShowPayoffConfig,
    targetMonths,
    setTargetMonths,
    committedPlan,
    committing,
    showLinkModal,
    setShowLinkModal,
    linkModalDebt,
    setLinkModalDebt,
    linkModalUrl,
    setLinkModalUrl,
    csvInputRef,
    allDebtsTable,
    payoffConfigTable,
    toggleDebtInPlan,
    handleSubmit,
    updateDebtItem,
    deleteDebtItem,
    openLinkModal,
    handleLinkSave,
    handleBonusSubmit,
    downloadTemplate,
    downloadExport,
    handleFileUpload,
    commitPlan,
    unlockPlan,
    retryLoad,
    totalDebt,
    totalPayments,
    badDebt,
    totalDueNow,
  };
}
