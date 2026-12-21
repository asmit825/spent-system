// Pivoted monthly payment schedule matrix with horizon slice, sticky axes, and 120-month disclosure.

import { ArrowUpRight, Check } from 'lucide-react';
import type { PayoffDebtSummary, PayoffScheduleMonth } from '@/app/lib/payoff-engine';
import { fmt, ScheduleHorizon, VisibleRows } from '../types';

interface PayoffMatrixViewProps {
  debtsOrder: PayoffDebtSummary[];
  schedule: PayoffScheduleMonth[];
  totalMonths: number;
  horizon: ScheduleHorizon;
  visibleRows: VisibleRows;
}

export default function PayoffMatrixView({
  debtsOrder,
  schedule,
  totalMonths,
  horizon,
  visibleRows,
}: PayoffMatrixViewProps) {
  if (debtsOrder.length === 0) {
    return (
      <div className="debts-empty-state">
        <span>All debts are excluded from this plan.</span>
      </div>
    );
  }

  const visibleSchedule = schedule.slice(0, horizon);
  const isScrollable = visibleRows !== 'all' && debtsOrder.length > visibleRows;
  const cappedMaxHeight =
    isScrollable && typeof visibleRows === 'number' ? 30 + visibleRows * 34 + 32 + 8 : undefined;

  return (
    <>
      {totalMonths > 120 && (
        <div className="debts-horizon-note">
          Showing the first 120 months (10-year horizon) of a {totalMonths}-month payoff schedule.
          Window totals reflect visible months only.
        </div>
      )}
      <div
        className={`debts-matrix-wrap${isScrollable ? ' is-capped' : ''}`}
        style={{ maxHeight: cappedMaxHeight }}
      >
        <table className="debts-matrix-table">
          <thead>
            <tr>
              <th scope="col">Debt</th>
              {visibleSchedule.map((row) => (
                <th
                  key={row.month}
                  scope="col"
                  style={{
                    color: row.is_current ? 'var(--as-accent-primary)' : undefined,
                    background: row.is_current
                      ? 'color-mix(in srgb, var(--as-accent-primary) 10%, var(--as-bg-elevated))'
                      : undefined,
                  }}
                >
                  {row.label}
                </th>
              ))}
              <th scope="col">Window Total</th>
            </tr>
          </thead>
          <tbody>
            {debtsOrder.map((d) => {
              const rowTotal = visibleSchedule.reduce(
                (sum, row) => sum + (row.payments[d.debt_id]?.pay || 0),
                0
              );
              return (
                <tr key={d.debt_id}>
                  <td title={d.debt_name}>{d.debt_name}</td>
                  {visibleSchedule.map((row) => {
                    const cell = row.payments[d.debt_id];
                    if (!cell || cell.pay <= 0.01) {
                      return (
                        <td
                          key={row.month}
                          style={{
                            color: 'var(--as-text-tertiary)',
                            background: row.is_current
                              ? 'color-mix(in srgb, var(--as-accent-primary) 5%, var(--as-bg-surface))'
                              : undefined,
                          }}
                        >
                          —
                        </td>
                      );
                    }
                    const isExtra = cell.pay > d.required_payment + 0.5;
                    const justPaidOff = cell.paid_off && cell.pay > 0;
                    return (
                      <td
                        key={row.month}
                        title={
                          justPaidOff
                            ? 'Final payoff month'
                            : isExtra
                            ? 'Includes rollover or extra payment'
                            : undefined
                        }
                        style={{
                          color: justPaidOff
                            ? 'var(--as-status-success)'
                            : isExtra
                            ? 'var(--as-status-info)'
                            : 'var(--as-text-primary)',
                          fontWeight: justPaidOff || isExtra ? 700 : 400,
                          background: justPaidOff
                            ? 'color-mix(in srgb, var(--as-status-success) 12%, var(--as-bg-surface))'
                            : row.is_current
                            ? 'color-mix(in srgb, var(--as-accent-primary) 6%, var(--as-bg-surface))'
                            : undefined,
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          {justPaidOff ? (
                            <Check size={11} strokeWidth={2.4} aria-hidden="true" focusable="false" />
                          ) : isExtra ? (
                            <ArrowUpRight size={11} strokeWidth={2.2} aria-hidden="true" focusable="false" />
                          ) : null}
                          <span>{fmt(cell.pay)}</span>
                        </span>
                      </td>
                    );
                  })}
                  <td>{fmt(rowTotal)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td>Total / mo</td>
              {visibleSchedule.map((row) => (
                <td
                  key={row.month}
                  style={{
                    color: 'var(--as-accent-primary)',
                    background: row.is_current
                      ? 'color-mix(in srgb, var(--as-accent-primary) 10%, var(--as-bg-elevated))'
                      : undefined,
                  }}
                >
                  {fmt(row.total)}
                </td>
              ))}
              <td>{fmt(visibleSchedule.reduce((sum, r) => sum + r.total, 0))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}
