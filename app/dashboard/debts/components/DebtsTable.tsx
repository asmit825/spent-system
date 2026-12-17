// Dense inline-editable Debts table with sticky scroll height toggle, search, and filtered footer totals.

import { AlertTriangle, CreditCard, ExternalLink, Link2, Plus } from 'lucide-react';
import { diagnoseDebt } from '@/app/lib/payoff-engine';
import DeleteButton from '../../components/DeleteButton';
import InlineEdit from '../../components/InlineEdit';
import TableHeader from '../../components/TableHeader';
import TableSearch from '../../components/TableSearch';
import {
  CommittedPlan,
  Debt,
  DebtTableControls,
  DEBT_TYPES,
  fmt,
  PAYMENT_STRATEGIES,
  TIER_DOT_CONFIG,
  VisibleRows,
} from '../types';

interface DebtsTableProps {
  debts: Debt[];
  loading: boolean;
  unauthorized: boolean;
  visibleRows: VisibleRows;
  onChangeVisibleRows: (rows: VisibleRows) => void;
  allDebtsTable: DebtTableControls;
  committedPlan: CommittedPlan | null;
  onOpenAddModal: () => void;
  onUpdateDebt: (id: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteDebt: (id: string) => Promise<void>;
  onOpenLinkModal: (debt: Debt) => void;
}

const ROW_LIMIT_OPTIONS: ReadonlyArray<{ value: VisibleRows; label: string }> = [
  { value: 5, label: '5' },
  { value: 10, label: '10' },
  { value: 'all', label: 'All' },
];

export default function DebtsTable({
  debts,
  loading,
  unauthorized,
  visibleRows,
  onChangeVisibleRows,
  allDebtsTable,
  committedPlan,
  onOpenAddModal,
  onUpdateDebt,
  onDeleteDebt,
  onOpenLinkModal,
}: DebtsTableProps) {
  const filtered = allDebtsTable.data;
  const isFiltered = allDebtsTable.searchQuery.trim().length > 0 && filtered.length !== debts.length;
  const isScrollable =
    visibleRows !== 'all' && !loading && !unauthorized && filtered.length > visibleRows;
  const cappedMaxHeight =
    isScrollable && typeof visibleRows === 'number' ? 30 + visibleRows * 34 + 32 : undefined;

  const filteredBalance = filtered.reduce((s, d) => s + (Number(d.balance) || 0), 0);
  const filteredMin = filtered.reduce((s, d) => s + (Number(d.minimum_payment) || 0), 0);
  const filteredDueNow = filtered.reduce((s, d) => s + (Number(d.amount_due_immediately) || 0), 0);
  const filteredMoInt = filtered.reduce((s, d) => s + diagnoseDebt(d).monthly_interest, 0);
  const filteredCalc = filtered.reduce((s, d) => s + (Number(d.calculated_payment) || 0), 0);

  return (
    <section className="debts-panel" aria-label="Accounts table">
      <div className="debts-panel-bar">
        <h3 className="debts-panel-title">
          <CreditCard
            size={14}
            strokeWidth={2.0}
            aria-hidden="true"
            focusable="false"
            style={{ color: 'var(--as-text-secondary)' }}
          />
          <span>Accounts</span>
          {!loading && !unauthorized && (
            <span className="debts-count-pill">
              {isFiltered ? `${filtered.length} of ${debts.length}` : debts.length}
            </span>
          )}
        </h3>

        <div className="debts-bar-controls">
          <div className="debts-row-limit-group">
            <span className="debts-row-limit-label">Rows:</span>
            <div className="debts-seg-control" role="group" aria-label="Visible debt rows">
              {ROW_LIMIT_OPTIONS.map((opt) => (
                <button
                  key={String(opt.value)}
                  type="button"
                  className={`debts-seg-btn${visibleRows === opt.value ? ' active' : ''}`}
                  aria-pressed={visibleRows === opt.value}
                  onClick={() => onChangeVisibleRows(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          {isScrollable && <span className="debts-overflow-hint">scroll for all</span>}
          <TableSearch
            searchQuery={allDebtsTable.searchQuery}
            setSearchQuery={allDebtsTable.setSearchQuery}
            isOpen={allDebtsTable.searchOpen}
            setIsOpen={allDebtsTable.setSearchOpen}
          />
        </div>
      </div>

      {loading ? (
        <div className="debts-loading-row" role="status" aria-label="Loading debts">
          <span style={{ fontSize: '0.75rem', color: 'var(--as-text-secondary)' }}>
            Loading debts...
          </span>
          <div className="skeleton" style={{ height: 30, width: '100%' }} />
          <div className="skeleton" style={{ height: 32, width: '100%' }} />
          <div className="skeleton" style={{ height: 32, width: '100%' }} />
        </div>
      ) : unauthorized ? (
        <div className="debts-empty-state">
          <span>Sign in to load debt records.</span>
        </div>
      ) : debts.length === 0 ? (
        <div className="debts-empty-state">
          <span>No debts recorded.</span>
          <button type="button" className="btn btn-primary btn-small" onClick={onOpenAddModal}>
            <Plus size={13} strokeWidth={2.0} aria-hidden="true" focusable="false" />
            <span>Add Debt</span>
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="debts-empty-state">
          <span>No debts match your search.</span>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => allDebtsTable.setSearchQuery('')}
          >
            Clear Search
          </button>
        </div>
      ) : (
        <div
          className={`debts-table-scroll${isScrollable ? ' is-capped' : ''}`}
          style={{ maxHeight: cappedMaxHeight }}
        >
          <table className="debts-table">
            <thead>
              <tr>
                <TableHeader
                  label="Debt"
                  sortKey="name"
                  activeKey={allDebtsTable.sortKey}
                  activeDirection={allDebtsTable.sortDirection}
                  onClick={allDebtsTable.requestSort}
                />
                <TableHeader
                  label="Type"
                  sortKey="debt_type"
                  activeKey={allDebtsTable.sortKey}
                  activeDirection={allDebtsTable.sortDirection}
                  onClick={allDebtsTable.requestSort}
                />
                <TableHeader
                  label="Tier"
                  sortKey="debt_quality"
                  activeKey={allDebtsTable.sortKey}
                  activeDirection={allDebtsTable.sortDirection}
                  onClick={allDebtsTable.requestSort}
                />
                <TableHeader
                  label="Balance"
                  sortKey="balance"
                  activeKey={allDebtsTable.sortKey}
                  activeDirection={allDebtsTable.sortDirection}
                  onClick={allDebtsTable.requestSort}
                  style={{ textAlign: 'right' }}
                />
                <TableHeader
                  label="APR"
                  sortKey="interest_rate"
                  activeKey={allDebtsTable.sortKey}
                  activeDirection={allDebtsTable.sortDirection}
                  onClick={allDebtsTable.requestSort}
                  style={{ textAlign: 'right' }}
                />
                <TableHeader
                  label="Min"
                  sortKey="minimum_payment"
                  activeKey={allDebtsTable.sortKey}
                  activeDirection={allDebtsTable.sortDirection}
                  onClick={allDebtsTable.requestSort}
                  style={{ textAlign: 'right' }}
                />
                <TableHeader
                  label="Due Now"
                  sortKey="amount_due_immediately"
                  activeKey={allDebtsTable.sortKey}
                  activeDirection={allDebtsTable.sortDirection}
                  onClick={allDebtsTable.requestSort}
                  style={{ textAlign: 'right' }}
                />
                <TableHeader
                  label="Mo. Int"
                  sortKey="monthly_interest"
                  activeKey={allDebtsTable.sortKey}
                  activeDirection={allDebtsTable.sortDirection}
                  onClick={allDebtsTable.requestSort}
                  style={{ textAlign: 'right' }}
                />
                <TableHeader
                  label="Strategy"
                  sortKey="payment_strategy"
                  activeKey={allDebtsTable.sortKey}
                  activeDirection={allDebtsTable.sortDirection}
                  onClick={allDebtsTable.requestSort}
                />
                <TableHeader
                  label="Calc"
                  sortKey="calculated_payment"
                  activeKey={allDebtsTable.sortKey}
                  activeDirection={allDebtsTable.sortDirection}
                  onClick={allDebtsTable.requestSort}
                  style={{ textAlign: 'right' }}
                />
                <th scope="col" className="col-actions">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => {
                const tierInfo = TIER_DOT_CONFIG[d.debt_quality] || TIER_DOT_CONFIG.neutral;
                const diag = diagnoseDebt(d);
                const strategyMeta = PAYMENT_STRATEGIES.find(
                  (p) => p.value === (d.payment_strategy || 'minimum')
                );
                const calcColor =
                  d.payment_strategy === 'payoff_plan'
                    ? 'var(--as-status-info)'
                    : d.payment_strategy === 'due_now'
                    ? 'var(--as-status-error)'
                    : 'var(--as-status-warning)';

                return (
                  <tr key={d.id}>
                    <td className="debts-name-cell" title={d.name}>
                      {d.name}
                    </td>
                    <td>
                      <select
                        value={d.debt_type}
                        aria-label={`Debt type for ${d.name}`}
                        className="debts-select-compact"
                        onChange={async (e) => {
                          await onUpdateDebt(d.id, { debt_type: e.target.value });
                        }}
                      >
                        {DEBT_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <span className="debts-tier-dot-label">
                        <span
                          className="debts-tier-dot"
                          style={{ backgroundColor: tierInfo.dotColor }}
                          aria-hidden="true"
                        />
                        <span>{tierInfo.label}</span>
                      </span>
                    </td>
                    <td className="amount">
                      <InlineEdit
                        value={d.balance}
                        ariaLabel={`Edit balance for ${d.name}`}
                        onSave={async (v) => {
                          await onUpdateDebt(d.id, { balance: Number(v) });
                        }}
                      />
                    </td>
                    <td className="amount">
                      <InlineEdit
                        value={d.interest_rate}
                        format="percent"
                        ariaLabel={`Edit APR for ${d.name}`}
                        onSave={async (v) => {
                          await onUpdateDebt(d.id, { interest_rate: Number(v) });
                        }}
                      />
                    </td>
                    <td className="amount">
                      <span className="debts-min-cell-wrap">
                        {diag.is_negative_amortization && (
                          <span
                            className="debts-neg-amort-icon"
                            title={`Minimum does not cover ${fmt(diag.monthly_interest)} monthly interest. Shortfall: ${fmt(diag.shortfall)}/mo.`}
                            aria-label={`Negative amortization warning for ${d.name}: shortfall ${fmt(diag.shortfall)} per month`}
                          >
                            <AlertTriangle size={12} strokeWidth={2.0} aria-hidden="true" focusable="false" />
                          </span>
                        )}
                        <InlineEdit
                          value={d.minimum_payment}
                          ariaLabel={`Edit minimum payment for ${d.name}`}
                          onSave={async (v) => {
                            await onUpdateDebt(d.id, { minimum_payment: Number(v) });
                          }}
                        />
                      </span>
                    </td>
                    <td
                      className="amount"
                      style={{
                        color:
                          Number(d.amount_due_immediately) > 0
                            ? 'var(--as-status-error)'
                            : 'var(--as-text-secondary)',
                        fontWeight: Number(d.amount_due_immediately) > 0 ? 700 : 400,
                      }}
                    >
                      <InlineEdit
                        value={d.amount_due_immediately || null}
                        ariaLabel={`Edit amount due now for ${d.name}`}
                        onSave={async (v) => {
                          await onUpdateDebt(d.id, {
                            amount_due_immediately: Number(v) || 0,
                          });
                        }}
                      />
                    </td>
                    <td className="amount" style={{ color: 'var(--as-status-warning)' }}>
                      {fmt(diag.monthly_interest)}
                    </td>
                    <td>
                      <select
                        value={d.payment_strategy || 'minimum'}
                        aria-label={`Monthly payment strategy for ${d.name}`}
                        className="debts-select-compact"
                        onChange={async (e) => {
                          await onUpdateDebt(d.id, { payment_strategy: e.target.value });
                        }}
                        style={{
                          color: strategyMeta ? strategyMeta.color : 'var(--as-text-primary)',
                          fontWeight: 600,
                        }}
                      >
                        {PAYMENT_STRATEGIES.map((p) => (
                          <option key={p.value} value={p.value}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="amount">
                      <span
                        className="debts-min-cell-wrap"
                        style={{ fontWeight: 700, color: calcColor }}
                        title={
                          d.payment_strategy === 'payoff_plan' && !committedPlan
                            ? 'Commit a payoff plan below to lock in target payments'
                            : `Strategy: ${d.payment_strategy || 'minimum'}`
                        }
                      >
                        {d.payment_strategy === 'payoff_plan' && !committedPlan && (
                          <AlertTriangle
                            size={12}
                            strokeWidth={2.0}
                            aria-hidden="true"
                            focusable="false"
                            style={{ color: 'var(--as-text-secondary)', flexShrink: 0 }}
                          />
                        )}
                        <span>{fmt(d.calculated_payment || 0)}</span>
                      </span>
                    </td>
                    <td className="col-actions">
                      <div className="row-actions-group">
                        {d.url && (
                          <a
                            href={d.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="icon-action-btn"
                            title="Visit payment site"
                            aria-label={`Visit payment site for ${d.name}`}
                          >
                            <ExternalLink size={13} strokeWidth={2.0} aria-hidden="true" focusable="false" />
                          </a>
                        )}
                        <button
                          type="button"
                          className="icon-action-btn"
                          onClick={() => onOpenLinkModal(d)}
                          title={d.url ? 'Edit payment link' : 'Add payment link'}
                          aria-label={`Edit payment link for ${d.name}`}
                        >
                          <Link2
                            size={13}
                            strokeWidth={2.0}
                            aria-hidden="true"
                            focusable="false"
                            style={{ color: d.url ? 'var(--as-status-info)' : undefined }}
                          />
                        </button>
                        <DeleteButton
                          onDelete={() => onDeleteDebt(d.id)}
                          ariaLabel={`Delete ${d.name}`}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}>
                  Total ({isFiltered ? `${filtered.length} of ${debts.length}` : debts.length})
                </td>
                <td className="amount">{fmt(filteredBalance)}</td>
                <td className="amount" style={{ color: 'var(--as-text-tertiary)' }}>
                  —
                </td>
                <td className="amount">{fmt(filteredMin)}</td>
                <td
                  className="amount"
                  style={{
                    color: filteredDueNow > 0 ? 'var(--as-status-error)' : 'var(--as-text-tertiary)',
                  }}
                >
                  {filteredDueNow > 0 ? fmt(filteredDueNow) : '—'}
                </td>
                <td className="amount" style={{ color: 'var(--as-status-warning)' }}>
                  {fmt(filteredMoInt)}
                </td>
                <td />
                <td className="amount" style={{ color: 'var(--as-status-info)' }}>
                  {fmt(filteredCalc)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}
