// Ranked Queue table view showing priority order, proportional payoff bars, interest, and payoff date.

import type { PayoffDebtSummary } from '@/app/lib/payoff-engine';
import { fmt, VisibleRows } from '../types';

interface PayoffQueueViewProps {
  debtsOrder: PayoffDebtSummary[];
  visibleRows: VisibleRows;
}

export default function PayoffQueueView({ debtsOrder, visibleRows }: PayoffQueueViewProps) {
  if (debtsOrder.length === 0) {
    return (
      <div className="debts-empty-state">
        <span>All debts are excluded from this plan.</span>
      </div>
    );
  }

  const maxMonths = Math.max(...debtsOrder.map((d) => d.months_to_payoff), 1);
  const isScrollable = visibleRows !== 'all' && debtsOrder.length > visibleRows;
  const cappedMaxHeight =
    isScrollable && typeof visibleRows === 'number' ? 30 + visibleRows * 34 : undefined;

  return (
    <div
      className={`debts-table-scroll${isScrollable ? ' is-capped' : ''}`}
      style={{ maxHeight: cappedMaxHeight }}
    >
      <table className="debts-table">
        <thead>
          <tr>
            <th scope="col" style={{ width: 32 }}>
              #
            </th>
            <th scope="col">Debt</th>
            <th scope="col" style={{ textAlign: 'right' }}>
              Balance
            </th>
            <th scope="col" style={{ textAlign: 'right' }}>
              APR
            </th>
            <th scope="col" style={{ textAlign: 'right' }}>
              Req/Mo
            </th>
            <th scope="col" style={{ width: '34%' }}>
              Payoff Horizon
            </th>
            <th scope="col" style={{ textAlign: 'right' }}>
              Est. Interest
            </th>
            <th scope="col" style={{ textAlign: 'right' }}>
              Payoff Date
            </th>
          </tr>
        </thead>
        <tbody>
          {debtsOrder.map((d) => {
            const pct = Math.max(4, Math.min(100, (d.months_to_payoff / maxMonths) * 100));
            const warn = d.hit_cap || d.is_negative_amortization;
            return (
              <tr key={d.debt_id}>
                <td className="amount" style={{ textAlign: 'left', color: 'var(--as-text-tertiary)' }}>
                  {d.order}
                </td>
                <td className="debts-name-cell" title={d.debt_name}>
                  {d.debt_name}
                </td>
                <td className="amount">{fmt(d.starting_balance)}</td>
                <td className="amount">{d.interest_rate.toFixed(2)}%</td>
                <td className="amount">{fmt(d.required_payment)}</td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div className="debts-track-bar-bg">
                      <div
                        className="debts-track-bar-fill"
                        style={{
                          width: `${pct}%`,
                          background: warn ? 'var(--as-status-error)' : 'var(--as-accent-primary)',
                        }}
                      />
                    </div>
                    <span
                      style={{
                        fontFamily: 'var(--as-font-mono)',
                        fontVariantNumeric: 'tabular-nums',
                        fontSize: '0.6875rem',
                        minWidth: 42,
                        textAlign: 'right',
                        color: warn ? 'var(--as-status-error)' : 'var(--as-text-secondary)',
                      }}
                    >
                      {d.months_to_payoff}m
                    </span>
                  </div>
                </td>
                <td className="amount" style={{ color: 'var(--as-status-error)' }}>
                  {fmt(d.total_interest)}
                </td>
                <td className="amount" style={{ color: 'var(--as-text-secondary)' }}>
                  {d.hit_cap ? 'Capped (600m)' : d.payoff_label}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
