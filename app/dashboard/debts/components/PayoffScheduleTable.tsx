// Horizontal pivoted monthly payment schedule table for the Payoff Plan section.

import { Check } from 'lucide-react';
import { fmt, PayoffPlanDebtOrder } from '../types';

export interface LegacyScheduleCell {
  pay: number;
  remaining: number;
  interest?: number;
  paidOff: boolean;
}

export interface LegacyScheduleRow {
  month: number;
  label: string;
  isCurrent: boolean;
  total: number;
  payments: Record<string, LegacyScheduleCell>;
}

interface PayoffScheduleTableProps {
  strategy: 'snowball' | 'avalanche';
  totalMonths: number;
  totalBudget: number;
  maxM: number;
  chartData: PayoffPlanDebtOrder[];
  schedule: LegacyScheduleRow[];
}

export default function PayoffScheduleTable({
  strategy,
  totalMonths,
  totalBudget,
  maxM,
  chartData,
  schedule,
}: PayoffScheduleTableProps) {
  return (
    <>
      <h4
        style={{
          marginTop: 24,
          marginBottom: 8,
          color: 'var(--as-text-secondary)',
          fontSize: '0.8125rem',
          fontWeight: 600,
          letterSpacing: '0.04em',
        }}
      >
        MONTHLY PAYMENT PLAN
        <span
          style={{
            fontWeight: 400,
            fontSize: '0.78rem',
            marginLeft: 8,
            letterSpacing: 'normal',
            color: 'var(--as-text-secondary)',
          }}
        >
          — Pay {fmt(totalBudget)}/mo total, directing extra toward{' '}
          {strategy === 'snowball' ? 'smallest balance' : 'highest APR'} first
        </span>
      </h4>
      {(maxM > 120 || totalMonths > 120) && (
        <p
          style={{
            fontSize: '0.8125rem',
            color: 'var(--as-text-secondary)',
            marginBottom: 12,
          }}
        >
          Showing the first 120 months (10-year horizon) of a {totalMonths}-month payoff schedule.
          Table totals reflect payments within this 120-month window.
        </p>
      )}
      <div className="scroll-table-wrapper" style={{ marginTop: 8 }}>
        <div className="scroll-table-inner">
          <table className="data-table" style={{ fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
            <thead style={{ position: 'sticky', top: 0, zIndex: 2 }}>
              <tr>
                <th
                  scope="col"
                  style={{
                    position: 'sticky',
                    left: 0,
                    top: 0,
                    zIndex: 3,
                    background: 'var(--as-bg-elevated)',
                    minWidth: 130,
                    borderRight: '1px solid var(--as-border-subtle)',
                  }}
                >
                  Debt
                </th>
                {schedule.map((row) => (
                  <th
                    key={row.month}
                    scope="col"
                    style={{
                      textAlign: 'right',
                      minWidth: 96,
                      padding: '8px 12px',
                      color: row.isCurrent ? 'var(--as-status-info)' : 'var(--as-text-secondary)',
                      background: row.isCurrent
                        ? 'color-mix(in srgb, var(--as-status-info) 12%, var(--as-bg-elevated))'
                        : 'var(--as-bg-elevated)',
                      borderBottom: row.isCurrent
                        ? '1px solid var(--as-border-strong)'
                        : undefined,
                    }}
                  >
                    {row.label}
                    {row.isCurrent && (
                      <div
                        style={{
                          fontSize: '0.6875rem',
                          fontWeight: 500,
                          color: 'var(--as-status-info)',
                          lineHeight: 1.2,
                          marginTop: 2,
                        }}
                      >
                        Current
                      </div>
                    )}
                  </th>
                ))}
                <th
                  scope="col"
                  style={{
                    textAlign: 'right',
                    fontWeight: 700,
                    minWidth: 108,
                    color: 'var(--as-text-primary)',
                    background: 'var(--as-bg-elevated)',
                    borderLeft: '1px solid var(--as-border-strong)',
                  }}
                >
                  Total Paid
                </th>
              </tr>
            </thead>
            <tbody>
              {chartData.map((d, di) => {
                const debtTotal = schedule.reduce(
                  (sum, row) => sum + (row.payments[d.debt_id]?.pay || 0),
                  0
                );
                const stickyRowBg = di % 2 === 1 ? 'var(--as-bg-elevated)' : 'var(--as-bg-surface)';
                return (
                  <tr key={d.debt_id}>
                    <td
                      style={{
                        fontWeight: 600,
                        position: 'sticky',
                        left: 0,
                        zIndex: 1,
                        background: stickyRowBg,
                        maxWidth: 180,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        borderRight: '1px solid var(--as-border-subtle)',
                      }}
                    >
                      {d.debt_name}
                    </td>
                    {schedule.map((row) => {
                      const p = row.payments[d.debt_id];
                      if (!p) {
                        return (
                          <td
                            key={row.month}
                            className="amount"
                            style={{
                              color: 'var(--as-text-secondary)',
                              background: row.isCurrent
                                ? 'color-mix(in srgb, var(--as-status-info) 6%, transparent)'
                                : stickyRowBg,
                            }}
                          >
                            —
                          </td>
                        );
                      }
                      const isExtra = p.pay > Number(d.required_payment) + 0.5;
                      const justPaidOff = p.paidOff && p.pay > 0;
                      return (
                        <td
                          key={row.month}
                          className="amount"
                          style={{
                            color:
                              p.paidOff && p.pay === 0
                                ? 'var(--as-text-secondary)'
                                : isExtra
                                ? 'var(--as-status-info)'
                                : 'var(--as-text-primary)',
                            fontWeight: isExtra ? 700 : 400,
                            background: justPaidOff
                              ? 'color-mix(in srgb, var(--as-status-success) 14%, transparent)'
                              : row.isCurrent
                              ? 'color-mix(in srgb, var(--as-status-info) 8%, transparent)'
                              : stickyRowBg,
                          }}
                        >
                          {p.pay > 0.01 ? (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'flex-end',
                                gap: 5,
                              }}
                            >
                              {justPaidOff && (
                                <Check
                                  size={12}
                                  strokeWidth={2.2}
                                  aria-hidden="true"
                                  focusable="false"
                                  style={{
                                    color: 'var(--as-status-success)',
                                    flexShrink: 0,
                                  }}
                                />
                              )}
                              <span>{fmt(p.pay)}</span>
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      );
                    })}
                    <td
                      className="amount"
                      style={{
                        fontWeight: 700,
                        color: 'var(--as-text-primary)',
                        background: stickyRowBg,
                        borderLeft: '1px solid var(--as-border-strong)',
                      }}
                    >
                      {fmt(debtTotal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td
                  style={{
                    fontWeight: 700,
                    position: 'sticky',
                    left: 0,
                    zIndex: 1,
                    background: 'var(--as-bg-elevated)',
                    borderRight: '1px solid var(--as-border-subtle)',
                  }}
                >
                  Total / mo
                </td>
                {schedule.map((row) => (
                  <td
                    key={row.month}
                    className="amount"
                    style={{
                      fontWeight: 700,
                      color: 'var(--as-status-info)',
                      background: row.isCurrent
                        ? 'color-mix(in srgb, var(--as-status-info) 12%, var(--as-bg-elevated))'
                        : 'var(--as-bg-elevated)',
                    }}
                  >
                    {fmt(row.total)}
                  </td>
                ))}
                <td
                  className="amount"
                  style={{
                    fontWeight: 700,
                    color: 'var(--as-text-primary)',
                    background: 'var(--as-bg-elevated)',
                    borderLeft: '1px solid var(--as-border-strong)',
                  }}
                >
                  {fmt(schedule.reduce((s, r) => s + r.total, 0))}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </>
  );
}
