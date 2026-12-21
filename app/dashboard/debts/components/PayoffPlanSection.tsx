// Consolidated Payoff Workbench combining Queue, Curve, and Matrix views with committed plan controls.

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Grid,
  ListOrdered,
  Mountain,
  Settings,
  Snowflake,
  TrendingDown,
  Unlock,
  X,
} from 'lucide-react';
import type { PayoffScheduleResponse, PayoffStrategy } from '@/app/lib/payoff-engine';
import { CommittedPlan, fmt, ScheduleHorizon, VisibleRows, WorkbenchView } from '../types';
import PayoffCurveChart from './PayoffCurveChart';
import PayoffMatrixView from './PayoffMatrixView';
import PayoffQueueView from './PayoffQueueView';

interface PayoffPlanSectionProps {
  payoff: PayoffScheduleResponse;
  strategy: PayoffStrategy;
  onChangeStrategy: (strategy: PayoffStrategy) => void;
  targetMonths: string;
  onChangeTargetMonths: (months: string) => void;
  excludedDebtIds: string[];
  committedPlan: CommittedPlan | null;
  committing: boolean;
  hasDebts: boolean;
  onCommitPlan: () => Promise<void>;
  onUnlockPlan: () => Promise<void>;
  onOpenConfigure: () => void;
}

const HORIZON_OPTIONS: ReadonlyArray<{ value: ScheduleHorizon; label: string }> = [
  { value: 12, label: '12m' },
  { value: 24, label: '24m' },
  { value: 120, label: 'All' },
];

const ROW_LIMIT_OPTIONS: ReadonlyArray<{ value: VisibleRows; label: string }> = [
  { value: 5, label: '5' },
  { value: 10, label: '10' },
  { value: 'all', label: 'All' },
];

export default function PayoffPlanSection({
  payoff,
  strategy,
  onChangeStrategy,
  targetMonths,
  onChangeTargetMonths,
  excludedDebtIds,
  committedPlan,
  committing,
  hasDebts,
  onCommitPlan,
  onUnlockPlan,
  onOpenConfigure,
}: PayoffPlanSectionProps) {
  const [view, setView] = useState<WorkbenchView>('queue');
  const [horizon, setHorizon] = useState<ScheduleHorizon>(24);
  const [visibleRows, setVisibleRows] = useState<VisibleRows>(5);

  const parsedTarget = targetMonths ? parseInt(targetMonths, 10) : NaN;
  const hasValidTarget = Number.isFinite(parsedTarget) && parsedTarget > 0;
  const targetDateLabel = hasValidTarget
    ? (() => {
        const now = new Date();
        const date = new Date(now.getFullYear(), now.getMonth() + parsedTarget, 1);
        return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      })()
    : null;

  const negAmortDebts = payoff.debts_order.filter((d) => d.is_negative_amortization);
  const cappedDebts = payoff.debts_order.filter((d) => d.hit_cap);
  const isScrollable =
    view !== 'curve' && visibleRows !== 'all' && payoff.debts_order.length > visibleRows;

  return (
    <section className="debts-panel" aria-label="Payoff workbench">
      <div className="debts-panel-bar">
        <div className="debts-bar-controls">
          <div className="debts-seg-control" role="group" aria-label="Payoff workbench view">
            <button
              type="button"
              className={`debts-seg-btn${view === 'queue' ? ' active' : ''}`}
              aria-pressed={view === 'queue'}
              onClick={() => setView('queue')}
            >
              <ListOrdered size={12} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              <span>Queue</span>
            </button>
            <button
              type="button"
              className={`debts-seg-btn${view === 'curve' ? ' active' : ''}`}
              aria-pressed={view === 'curve'}
              onClick={() => setView('curve')}
            >
              <TrendingDown size={12} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              <span>Curve</span>
            </button>
            <button
              type="button"
              className={`debts-seg-btn${view === 'matrix' ? ' active' : ''}`}
              aria-pressed={view === 'matrix'}
              onClick={() => setView('matrix')}
            >
              <Grid size={12} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              <span>Matrix</span>
            </button>
          </div>

          <span className="debts-telemetry">
            <strong
              style={{
                color: payoff.hit_cap ? 'var(--as-status-error)' : 'var(--as-status-success)',
              }}
            >
              {payoff.total_months} mo
            </strong>
            <span aria-hidden="true">·</span>
            <span>
              <strong style={{ color: 'var(--as-status-error)' }}>
                {fmt(payoff.total_interest_paid)}
              </strong>{' '}
              int
            </span>
            <span aria-hidden="true">·</span>
            <strong style={{ color: 'var(--as-text-primary)' }}>
              {fmt(payoff.total_budget)}/mo
            </strong>
          </span>
        </div>

        <div className="debts-bar-controls">
          <div className="debts-row-limit-group">
            <span className="debts-row-limit-label">Rows:</span>
            <div className="debts-seg-control" role="group" aria-label="Visible payoff workbench rows">
              {ROW_LIMIT_OPTIONS.map((opt) => (
                <button
                  key={String(opt.value)}
                  type="button"
                  className={`debts-seg-btn${visibleRows === opt.value ? ' active' : ''}`}
                  aria-pressed={visibleRows === opt.value}
                  onClick={() => setVisibleRows(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          {isScrollable && <span className="debts-overflow-hint">scroll for all</span>}

          {view === 'matrix' && (
            <div className="debts-seg-control" role="group" aria-label="Schedule horizon">
              {HORIZON_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`debts-seg-btn${horizon === opt.value ? ' active' : ''}`}
                  aria-pressed={horizon === opt.value}
                  onClick={() => setHorizon(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <div className="debts-target-wrap">
            <input
              type="number"
              min={1}
              max={600}
              className="debts-target-input"
              aria-label="Target payoff months"
              value={targetMonths}
              onChange={(e) => onChangeTargetMonths(e.target.value)}
              placeholder={`${payoff.total_months || 12} mo`}
            />
            {targetMonths && (
              <button
                type="button"
                className="icon-action-btn"
                onClick={() => onChangeTargetMonths('')}
                aria-label="Clear target payoff months"
                title="Clear target payoff months"
              >
                <X size={12} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              </button>
            )}
            {targetDateLabel && (
              <span className="debts-target-date">by {targetDateLabel}</span>
            )}
          </div>

          <div className="debts-seg-control" role="group" aria-label="Payoff strategy">
            <button
              type="button"
              className={`debts-seg-btn${strategy === 'snowball' ? ' active' : ''}`}
              aria-pressed={strategy === 'snowball'}
              onClick={() => onChangeStrategy('snowball')}
            >
              <Snowflake size={12} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              <span>Snowball</span>
            </button>
            <button
              type="button"
              className={`debts-seg-btn${strategy === 'avalanche' ? ' active' : ''}`}
              aria-pressed={strategy === 'avalanche'}
              onClick={() => onChangeStrategy('avalanche')}
            >
              <Mountain size={12} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              <span>Avalanche</span>
            </button>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={onOpenConfigure}
            aria-label="Configure payoff debts"
            title="Configure payoff debts"
          >
            <Settings size={13} strokeWidth={2.0} aria-hidden="true" focusable="false" />
            <span>Configure</span>
            {excludedDebtIds.length > 0 && (
              <span className="debts-count-pill">{excludedDebtIds.length} excl</span>
            )}
          </button>

          {committedPlan ? (
            <button
              type="button"
              className="btn btn-secondary btn-small"
              style={{
                color: 'var(--as-status-success)',
                borderColor: 'color-mix(in srgb, var(--as-status-success) 35%, transparent)',
              }}
              disabled={committing || !hasDebts}
              onClick={onUnlockPlan}
            >
              <Unlock size={13} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              <span>{committing ? 'Unlocking...' : 'Unlock'}</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-small"
              style={{
                color: 'var(--as-status-info)',
                borderColor: 'color-mix(in srgb, var(--as-status-info) 35%, transparent)',
              }}
              disabled={committing || !hasDebts}
              onClick={onCommitPlan}
            >
              <CheckCircle2 size={13} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              <span>{committing ? 'Committing...' : 'Commit'}</span>
            </button>
          )}
        </div>
      </div>

      {excludedDebtIds.length > 0 && (
        <div className="debts-inline-alert debts-inline-alert-warning" role="status">
          <AlertTriangle size={13} strokeWidth={2.0} aria-hidden="true" focusable="false" />
          <span>
            {excludedDebtIds.length} debt{excludedDebtIds.length > 1 ? 's' : ''} excluded from
            this plan.
          </span>
        </div>
      )}

      {(payoff.hit_cap || negAmortDebts.length > 0) && (
        <div className="debts-inline-alert" role="status">
          <AlertTriangle size={13} strokeWidth={2.0} aria-hidden="true" focusable="false" />
          <span>
            {cappedDebts.length > 0
              ? `600-month cap reached on ${cappedDebts.map((d) => d.debt_name).join(', ')}. Increase payments or rollover to pay off balance.`
              : `Negative amortization on ${negAmortDebts.map((d) => d.debt_name).join(', ')} (minimum payment below monthly interest; rescued via rollover).`}
          </span>
        </div>
      )}

      {view === 'queue' && (
        <PayoffQueueView debtsOrder={payoff.debts_order} visibleRows={visibleRows} />
      )}
      {view === 'curve' && (
        <PayoffCurveChart
          debtsOrder={payoff.debts_order}
          schedule={payoff.schedule}
          visibleRows={visibleRows}
        />
      )}
      {view === 'matrix' && (
        <PayoffMatrixView
          debtsOrder={payoff.debts_order}
          schedule={payoff.schedule}
          totalMonths={payoff.total_months}
          horizon={horizon}
          visibleRows={visibleRows}
        />
      )}
    </section>
  );
}
