// Header, error banner, and summary metric cards for the Debts route.

import { AlertTriangle, CreditCard, Zap } from 'lucide-react';
import { fmt } from '../types';

interface DebtsHeaderStatsProps {
  loading: boolean;
  error: string | null;
  totalDebt: number;
  totalPayments: number;
  goodDebt: number;
  badDebt: number;
  totalDueNow: number;
  onRetry: () => void;
}

export default function DebtsHeaderStats({
  loading,
  error,
  totalDebt,
  totalPayments,
  goodDebt,
  badDebt,
  totalDueNow,
  onRetry,
}: DebtsHeaderStatsProps) {
  return (
    <>
      <div className="page-header">
        <div>
          <h2>
            <CreditCard
              size={20}
              strokeWidth={2.0}
              aria-hidden="true"
              focusable="false"
              style={{ color: 'var(--as-accent-primary)', flexShrink: 0 }}
            />
            <span>Debts &amp; Payoff Strategy</span>
          </h2>
          <p>Track liabilities, interest rates, and monthly payoff amortization.</p>
        </div>
      </div>

      {error && (
        <div className="error-state-banner section" role="alert">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AlertTriangle size={16} strokeWidth={2.0} aria-hidden="true" focusable="false" />
            <span>{error}</span>
          </div>
          <button type="button" className="btn btn-secondary btn-small" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}

      <div className={`debt-stats-grid ${!loading && totalDueNow > 0 ? 'cols-5' : ''} section`}>
        <div className={`stat-card${!loading && Math.abs(totalDebt) < 0.005 ? ' stat-zero' : ''}`}>
          <div className="stat-label">Total Debt</div>
          {loading ? (
            <div className="skeleton" style={{ height: 28, width: 120, marginTop: 6 }} />
          ) : (
            <div className="stat-value tabular-nums">{fmt(totalDebt)}</div>
          )}
        </div>
        <div
          className={`stat-card${!loading && Math.abs(totalPayments) < 0.005 ? ' stat-zero' : ''}`}
        >
          <div className="stat-label">Monthly Payments</div>
          {loading ? (
            <div className="skeleton" style={{ height: 28, width: 110, marginTop: 6 }} />
          ) : (
            <div className="stat-value tabular-nums">{fmt(totalPayments)}</div>
          )}
        </div>
        <div className={`stat-card${!loading && goodDebt <= 0.005 ? ' stat-zero' : ''}`}>
          <div className="stat-label">Good Debt</div>
          {loading ? (
            <div className="skeleton" style={{ height: 28, width: 110, marginTop: 6 }} />
          ) : (
            <>
              <div
                className="stat-value tabular-nums"
                style={{
                  color: goodDebt > 0.005 ? 'var(--as-status-success)' : 'var(--as-text-tertiary)',
                }}
              >
                {fmt(goodDebt)}
              </div>
              <div className="stat-sub tabular-nums" style={{ color: 'var(--as-text-secondary)' }}>
                {totalDebt > 0 ? ((goodDebt / totalDebt) * 100).toFixed(0) : 0}% of total
              </div>
            </>
          )}
        </div>
        <div className={`stat-card${!loading && badDebt <= 0.005 ? ' stat-zero' : ''}`}>
          <div className="stat-label">Bad Debt</div>
          {loading ? (
            <div className="skeleton" style={{ height: 28, width: 110, marginTop: 6 }} />
          ) : (
            <>
              <div
                className="stat-value tabular-nums"
                style={{
                  color: badDebt > 0.005 ? 'var(--as-status-error)' : 'var(--as-text-tertiary)',
                }}
              >
                {fmt(badDebt)}
              </div>
              <div className="stat-sub tabular-nums" style={{ color: 'var(--as-text-secondary)' }}>
                {totalDebt > 0 ? ((badDebt / totalDebt) * 100).toFixed(0) : 0}% of total
              </div>
            </>
          )}
        </div>
        {!loading && totalDueNow > 0 && (
          <div className="stat-card">
            <div
              className="stat-label"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                color: 'var(--as-status-error)',
              }}
            >
              <Zap size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              Amount Due Now
            </div>
            <div className="stat-value tabular-nums" style={{ color: 'var(--as-status-error)' }}>
              {fmt(totalDueNow)}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
