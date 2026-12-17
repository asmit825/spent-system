// Modal for toggling which debts are included or excluded from the payoff simulation.

import { Eye, EyeOff, Settings } from 'lucide-react';
import TableHeader from '../../components/TableHeader';
import TableSearch from '../../components/TableSearch';
import { DebtTableControls, fmt, getDebtTypeLabel } from '../types';

interface ConfigurePayoffModalProps {
  open: boolean;
  payoffConfigTable: DebtTableControls;
  excludedDebtIds: string[];
  onToggleDebt: (id: string) => void;
  onIncludeAll: () => void;
  onClose: () => void;
}

export default function ConfigurePayoffModal({
  open,
  payoffConfigTable,
  excludedDebtIds,
  onToggleDebt,
  onIncludeAll,
  onClose,
}: ConfigurePayoffModalProps) {
  if (!open) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="payoff-config-modal-title"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 700 }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <h3
            id="payoff-config-modal-title"
            style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}
          >
            <Settings size={16} strokeWidth={2.0} aria-hidden="true" focusable="false" />
            Configure Payoff Plan
          </h3>
          <TableSearch
            searchQuery={payoffConfigTable.searchQuery}
            setSearchQuery={payoffConfigTable.setSearchQuery}
            isOpen={payoffConfigTable.searchOpen}
            setIsOpen={payoffConfigTable.setSearchOpen}
          />
        </div>
        <p style={{ color: 'var(--as-text-secondary)', fontSize: '0.85rem', marginBottom: 16 }}>
          Toggle which debts are excluded from the payoff calculation.
        </p>
        {payoffConfigTable.data.length === 0 ? (
          <div className="empty-state" style={{ padding: 24 }}>
            <p>No debts match &ldquo;{payoffConfigTable.searchQuery}&rdquo;.</p>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => payoffConfigTable.setSearchQuery('')}
              style={{ marginTop: 8 }}
            >
              Clear Search
            </button>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table" style={{ fontSize: '0.85rem' }}>
              <thead>
                <tr>
                  <th scope="col" style={{ width: 48 }}>
                    <span className="sr-only">Exclude from plan</span>
                  </th>
                  <TableHeader
                    label="Name"
                    sortKey="name"
                    activeKey={payoffConfigTable.sortKey}
                    activeDirection={payoffConfigTable.sortDirection}
                    onClick={payoffConfigTable.requestSort}
                  />
                  <TableHeader
                    label="Type"
                    sortKey="debt_type"
                    activeKey={payoffConfigTable.sortKey}
                    activeDirection={payoffConfigTable.sortDirection}
                    onClick={payoffConfigTable.requestSort}
                  />
                  <TableHeader
                    label="Balance"
                    sortKey="balance"
                    activeKey={payoffConfigTable.sortKey}
                    activeDirection={payoffConfigTable.sortDirection}
                    onClick={payoffConfigTable.requestSort}
                    style={{ textAlign: 'right' }}
                  />
                  <TableHeader
                    label="APR"
                    sortKey="interest_rate"
                    activeKey={payoffConfigTable.sortKey}
                    activeDirection={payoffConfigTable.sortDirection}
                    onClick={payoffConfigTable.requestSort}
                    style={{ textAlign: 'right' }}
                  />
                  <TableHeader
                    label="Min Payment"
                    sortKey="minimum_payment"
                    activeKey={payoffConfigTable.sortKey}
                    activeDirection={payoffConfigTable.sortDirection}
                    onClick={payoffConfigTable.requestSort}
                    style={{ textAlign: 'right' }}
                  />
                </tr>
              </thead>
              <tbody>
                {payoffConfigTable.data.map((d) => {
                  const excluded = excludedDebtIds.includes(d.id);
                  return (
                    <tr
                      key={d.id}
                      style={{ opacity: excluded ? 0.5 : 1, transition: 'opacity 0.15s' }}
                    >
                      <td>
                        <button
                          type="button"
                          className="icon-action-btn"
                          onClick={() => onToggleDebt(d.id)}
                          aria-pressed={excluded}
                          title={excluded ? 'Include in plan' : 'Exclude from plan'}
                          aria-label={`Exclude ${d.name} from payoff plan`}
                        >
                          {excluded ? (
                            <EyeOff size={16} strokeWidth={2.0} aria-hidden="true" focusable="false" />
                          ) : (
                            <Eye size={16} strokeWidth={2.0} aria-hidden="true" focusable="false" />
                          )}
                        </button>
                      </td>
                      <td style={{ fontWeight: 600 }}>{d.name}</td>
                      <td>
                        <span style={{ fontSize: '0.78rem', color: 'var(--as-text-secondary)' }}>
                          {getDebtTypeLabel(d.debt_type)}
                        </span>
                      </td>
                      <td className="amount">{fmt(d.balance)}</td>
                      <td className="amount">{Number(d.interest_rate).toFixed(2)}%</td>
                      <td className="amount">{fmt(d.minimum_payment)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="modal-actions" style={{ marginTop: 16 }}>
          {excludedDebtIds.length > 0 && (
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={onIncludeAll}
              style={{ marginRight: 'auto' }}
            >
              Include All
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
