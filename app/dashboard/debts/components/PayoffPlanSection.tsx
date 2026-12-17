// Payoff Plan section displaying strategy controls, target timeline, bar chart, and schedule.

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  Mountain,
  Settings,
  Snowflake,
  Target,
  TrendingUp,
  Unlock,
  X,
} from 'lucide-react';
import { CommittedPlan, fmt, PayoffPlanResult } from '../types';
import PayoffScheduleTable, { LegacyScheduleRow } from './PayoffScheduleTable';

interface PayoffPlanSectionProps {
  payoff: PayoffPlanResult;
  strategy: 'snowball' | 'avalanche';
  onChangeStrategy: (strategy: 'snowball' | 'avalanche') => void;
  targetMonths: string;
  onChangeTargetMonths: (months: string) => void;
  excludedDebtIds: string[];
  committedPlan: CommittedPlan | null;
  committing: boolean;
  totalPayments: number;
  onCommitPlan: () => Promise<void>;
  onUnlockPlan: () => Promise<void>;
  onOpenConfigure: () => void;
}

export default function PayoffPlanSection({
  payoff,
  strategy,
  onChangeStrategy,
  targetMonths,
  onChangeTargetMonths,
  excludedDebtIds,
  committedPlan,
  committing,
  totalPayments,
  onCommitPlan,
  onUnlockPlan,
  onOpenConfigure,
}: PayoffPlanSectionProps) {
  const now = new Date();
  const maxM = Math.max(...payoff.debts_order.map((d) => d.months_to_payoff), 1);
  const tickCount = Math.min(maxM, 12);
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) =>
    Math.round((i * maxM) / tickCount)
  );
  const formatMonthTick = (v: number) => {
    const d = new Date(now);
    d.setMonth(d.getMonth() + v);
    return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  };
  const chartData = payoff.debts_order.map((d) => {
    const payoffDate = new Date(now);
    payoffDate.setMonth(payoffDate.getMonth() + d.months_to_payoff);
    return {
      ...d,
      payoff_label: payoffDate.toLocaleDateString('en-US', {
        month: 'short',
        year: '2-digit',
      }),
    };
  });

  const debtStates = payoff.debts_order.map((d) => ({
    id: d.debt_id,
    name: d.debt_name,
    balance: Number(d.starting_balance),
    rate: Number(d.interest_rate) / 100 / 12,
    minPay: Number(d.required_payment),
  }));
  const totalBudget = debtStates.reduce((s, d) => s + d.minPay, 0);
  const schedule: LegacyScheduleRow[] = [];
  const simMonths = Math.min(maxM, 120);

  for (let m = 0; m < simMonths; m++) {
    const monthDate = new Date(now);
    monthDate.setMonth(monthDate.getMonth() + m);
    const label = monthDate.toLocaleDateString('en-US', {
      month: 'short',
      year: '2-digit',
    });
    const row: LegacyScheduleRow = { month: m, label, payments: {}, total: 0, isCurrent: m === 0 };

    let remaining_budget = totalBudget;
    for (const ds of debtStates) {
      if (ds.balance <= 0.01) {
        row.payments[ds.id] = { pay: 0, remaining: 0, paidOff: true };
        continue;
      }
      const interest = ds.balance * ds.rate;
      const minDue = Math.min(ds.minPay, ds.balance + interest);
      row.payments[ds.id] = {
        pay: minDue,
        remaining: ds.balance,
        interest,
        paidOff: false,
      };
      remaining_budget -= minDue;
    }

    for (const ds of debtStates) {
      if (ds.balance <= 0.01 || remaining_budget <= 0.01) continue;
      const p = row.payments[ds.id];
      const canApply = Math.min(remaining_budget, ds.balance + (p.interest || 0) - p.pay);
      if (canApply > 0.01) {
        p.pay += canApply;
        remaining_budget -= canApply;
      }
      break;
    }

    for (const ds of debtStates) {
      if (ds.balance <= 0.01) continue;
      const p = row.payments[ds.id];
      const interest = ds.balance * ds.rate;
      ds.balance = Math.max(0, ds.balance + interest - p.pay);
      p.remaining = ds.balance;
      p.paidOff = ds.balance <= 0.01;
      row.total += p.pay;
    }

    schedule.push(row);
    if (debtStates.every((ds) => ds.balance <= 0.01)) break;
  }

  return (
    <div className="card section">
      <div className="card-header">
        <h3>
          <TrendingUp
            size={16}
            strokeWidth={2.0}
            aria-hidden="true"
            focusable="false"
            style={{ color: 'var(--as-text-secondary)' }}
          />
          <span>Payoff Plan</span>
        </h3>
        <div className="card-header-actions">
          {committedPlan ? (
            <button
              type="button"
              className="btn btn-secondary btn-small"
              style={{
                color: 'var(--as-status-success)',
                borderColor: 'color-mix(in srgb, var(--as-status-success) 35%, transparent)',
              }}
              disabled={committing}
              onClick={onUnlockPlan}
            >
              <Unlock size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              {committing ? 'Unlocking...' : 'Unlock Plan'}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-small"
              style={{
                color: 'var(--as-status-info)',
                borderColor: 'color-mix(in srgb, var(--as-status-info) 35%, transparent)',
              }}
              disabled={committing}
              onClick={onCommitPlan}
            >
              <CheckCircle2 size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              {committing ? 'Committing...' : 'Commit This Plan'}
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-small" onClick={onOpenConfigure}>
            <Settings size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
            Configure
          </button>
          <div className="seg-tabs" role="group" aria-label="Payoff strategy">
            <button
              type="button"
              className={`seg-tab${strategy === 'snowball' ? ' active' : ''}`}
              aria-pressed={strategy === 'snowball'}
              onClick={() => onChangeStrategy('snowball')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <Snowflake size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              Snowball
            </button>
            <button
              type="button"
              className={`seg-tab${strategy === 'avalanche' ? ' active' : ''}`}
              aria-pressed={strategy === 'avalanche'}
              onClick={() => onChangeStrategy('avalanche')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <Mountain size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              Avalanche
            </button>
          </div>
        </div>
      </div>

      {excludedDebtIds.length > 0 && (
        <div
          style={{
            padding: '8px 14px',
            background: 'color-mix(in srgb, var(--as-status-warning) 10%, transparent)',
            border: '1px solid color-mix(in srgb, var(--as-status-warning) 30%, transparent)',
            borderRadius: 'var(--as-radius-md)',
            marginBottom: 16,
            fontSize: '0.8125rem',
            color: 'var(--as-status-warning)',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <AlertTriangle size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
          {excludedDebtIds.length} debt{excludedDebtIds.length > 1 ? 's' : ''} excluded from this
          plan
        </div>
      )}

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 12,
          marginBottom: 16,
          padding: '12px 16px',
          background: 'var(--as-bg-base)',
          borderRadius: 'var(--as-radius-md)',
          border: '1px solid var(--as-border-subtle)',
        }}
      >
        <label
          htmlFor="target-payoff-months"
          style={{
            fontSize: '0.85rem',
            color: 'var(--as-text-secondary)',
            whiteSpace: 'nowrap',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            margin: 0,
          }}
        >
          <Target size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
          Target payoff in
        </label>
        <div className="input-unit-wrap" style={{ width: 96 }}>
          <input
            id="target-payoff-months"
            aria-label="Target payoff months"
            type="number"
            min="1"
            max="600"
            className="has-unit-right"
            value={targetMonths}
            onChange={(e) => onChangeTargetMonths(e.target.value)}
            placeholder={String(payoff.total_months || 12)}
            style={{
              width: '100%',
              height: 32,
              minHeight: 32,
              padding: '0 32px 0 10px',
              background: 'var(--as-bg-surface)',
              border: '1px solid var(--as-border-subtle)',
              borderRadius: 'var(--as-radius-sm)',
              color: 'var(--as-text-primary)',
              fontFamily: 'var(--as-font-mono)',
              fontVariantNumeric: 'tabular-nums',
              fontSize: '0.85rem',
              fontWeight: 600,
            }}
          />
          <span className="input-unit-right" aria-hidden="true">
            mo
          </span>
        </div>
        {targetMonths && (
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => onChangeTargetMonths('')}
            aria-label="Clear target payoff months"
          >
            <X size={12} strokeWidth={2.0} aria-hidden="true" focusable="false" />
            Clear
          </button>
        )}
        {targetMonths &&
          (() => {
            const targetDate = new Date();
            targetDate.setMonth(targetDate.getMonth() + parseInt(targetMonths, 10));
            return (
              <span
                className="tabular-nums"
                style={{
                  marginLeft: 'auto',
                  fontSize: '0.8125rem',
                  color: 'var(--as-status-success)',
                  fontWeight: 600,
                }}
              >
                Debt-free by{' '}
                {targetDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
              </span>
            );
          })()}
      </div>

      <div
        className={`payoff-stats-grid ${targetMonths ? 'cols-4' : ''}`}
        style={{
          padding: '16px 20px',
          marginBottom: 24,
          background: 'var(--as-bg-base)',
          border: '1px solid var(--as-border-subtle)',
          borderRadius: 'var(--as-radius-md)',
        }}
      >
        <div>
          <div className="stat-label">Strategy</div>
          <div
            style={{
              fontSize: '1.15rem',
              fontWeight: 700,
              color: 'var(--as-status-info)',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              marginTop: 4,
            }}
          >
            {payoff.strategy === 'snowball' ? (
              <>
                <Snowflake size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
                Snowball
              </>
            ) : (
              <>
                <Mountain size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
                Avalanche
              </>
            )}
          </div>
          <div className="stat-sub" style={{ color: 'var(--as-text-secondary)' }}>
            {payoff.strategy === 'snowball' ? 'Smallest balance first' : 'Highest APR first'}
          </div>
        </div>
        <div>
          <div className="stat-label">Months to Debt-Free</div>
          <div
            className="tabular-nums"
            style={{
              fontSize: '1.35rem',
              fontWeight: 700,
              fontFamily: 'var(--as-font-mono)',
              color: 'var(--as-status-success)',
              marginTop: 4,
            }}
          >
            {payoff.total_months}
          </div>
          <div className="stat-sub tabular-nums" style={{ color: 'var(--as-text-secondary)' }}>
            {(payoff.total_months / 12).toFixed(1)} years
          </div>
        </div>
        <div>
          <div className="stat-label">Total Interest Paid</div>
          <div
            className="tabular-nums"
            style={{
              fontSize: '1.35rem',
              fontWeight: 700,
              fontFamily: 'var(--as-font-mono)',
              color:
                payoff.total_interest_paid > 0.005
                  ? 'var(--as-status-error)'
                  : 'var(--as-text-tertiary)',
              marginTop: 4,
            }}
          >
            {fmt(payoff.total_interest_paid)}
          </div>
        </div>
        {targetMonths && (
          <div>
            <div className="stat-label">Required Monthly Total</div>
            <div
              className="tabular-nums"
              style={{
                fontSize: '1.35rem',
                fontWeight: 700,
                fontFamily: 'var(--as-font-mono)',
                color: 'var(--as-status-info)',
                marginTop: 4,
              }}
            >
              {fmt(payoff.debts_order.reduce((s, d) => s + Number(d.required_payment), 0))}
            </div>
            <div className="stat-sub tabular-nums" style={{ color: 'var(--as-text-secondary)' }}>
              vs {fmt(totalPayments)} minimum
            </div>
          </div>
        )}
      </div>

      <h4
        style={{
          marginBottom: 12,
          color: 'var(--as-text-secondary)',
          fontSize: '0.8125rem',
          fontWeight: 600,
          letterSpacing: '0.04em',
        }}
      >
        PAYOFF TIMELINE
      </h4>
      <div style={{ width: '100%', minWidth: 0 }}>
        <ResponsiveContainer
          width="100%"
          height={Math.max(160, payoff.debts_order.length * 50)}
          minWidth={0}
          minHeight={160}
        >
          <BarChart data={chartData} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" stroke="var(--as-border-subtle)" />
            <XAxis
              type="number"
              stroke="var(--as-text-secondary)"
              fontSize={12}
              tick={{
                fill: 'var(--as-text-secondary)',
                fontSize: 12,
                fontFamily: 'var(--as-font-mono)',
              }}
              ticks={ticks}
              tickFormatter={formatMonthTick}
              domain={[0, maxM]}
              fontFamily="var(--as-font-mono)"
            />
            <YAxis
              type="category"
              dataKey="debt_name"
              width={120}
              stroke="var(--as-text-secondary)"
              fontSize={12}
              tick={{ fill: 'var(--as-text-secondary)', fontSize: 12 }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--as-bg-overlay)',
                border: '1px solid var(--as-border-strong)',
                borderRadius: 'var(--as-radius-md)',
                color: 'var(--as-text-primary)',
                fontFamily: 'var(--as-font-mono)',
                fontSize: '0.8125rem',
              }}
              itemStyle={{ color: 'var(--as-text-primary)' }}
              labelStyle={{ color: 'var(--as-text-primary)', fontWeight: 600 }}
              cursor={{
                fill: 'color-mix(in srgb, var(--as-text-primary) 5%, transparent)',
              }}
              formatter={(v, name) =>
                name === 'months_to_payoff' || name === 'Months'
                  ? `${v} months`
                  : fmt(Number(v))
              }
            />
            <Bar
              dataKey="months_to_payoff"
              fill="var(--as-accent-primary)"
              radius={[0, 4, 4, 0]}
              name="Months"
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <PayoffScheduleTable
        strategy={payoff.strategy}
        totalMonths={payoff.total_months}
        totalBudget={totalBudget}
        maxM={maxM}
        chartData={chartData}
        schedule={schedule}
      />
    </div>
  );
}
