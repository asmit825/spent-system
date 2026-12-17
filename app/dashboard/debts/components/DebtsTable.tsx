// Editable All Debts table card with CSV import/export actions and search/sort state.

import { RefObject } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  FileUp,
  Link2,
  Plus,
  Target,
  Upload,
  XCircle,
} from 'lucide-react';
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
  QUALITY_CONFIG,
} from '../types';

interface DebtsTableProps {
  debts: Debt[];
  loading: boolean;
  uploadingCsv: boolean;
  csvInputRef: RefObject<HTMLInputElement | null>;
  allDebtsTable: DebtTableControls;
  committedPlan: CommittedPlan | null;
  onDownloadTemplate: () => void;
  onDownloadExport: () => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onOpenBonusModal: () => void;
  onOpenAddModal: () => void;
  onUpdateDebt: (id: string, payload: Record<string, unknown>) => Promise<void>;
  onDeleteDebt: (id: string) => Promise<void>;
  onOpenLinkModal: (debt: Debt) => void;
}

export default function DebtsTable({
  debts,
  loading,
  uploadingCsv,
  csvInputRef,
  allDebtsTable,
  committedPlan,
  onDownloadTemplate,
  onDownloadExport,
  onFileUpload,
  onOpenBonusModal,
  onOpenAddModal,
  onUpdateDebt,
  onDeleteDebt,
  onOpenLinkModal,
}: DebtsTableProps) {
  return (
    <div className="card section">
      <div className="card-header">
        <h3>
          <CreditCard
            size={16}
            strokeWidth={2.0}
            aria-hidden="true"
            focusable="false"
            style={{ color: 'var(--as-text-secondary)' }}
          />
          <span>All Debts</span>
        </h3>
        <div className="card-header-actions">
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={onDownloadTemplate}
            title="Download CSV template"
          >
            <Download size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
            Template
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={onDownloadExport}
            disabled={debts.length === 0}
            title="Export debts to CSV"
          >
            <Upload size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
            Export
          </button>
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv"
            onChange={onFileUpload}
            className="sr-only"
            tabIndex={-1}
            aria-label="Upload debts CSV file"
          />
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => csvInputRef.current?.click()}
            disabled={uploadingCsv}
            title="Upload CSV file"
          >
            <FileUp size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
            {uploadingCsv ? 'Uploading...' : 'Upload'}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={onOpenBonusModal}
            disabled={debts.length === 0}
          >
            <Target size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
            Plan Bonus
          </button>
          <TableSearch
            searchQuery={allDebtsTable.searchQuery}
            setSearchQuery={allDebtsTable.setSearchQuery}
            isOpen={allDebtsTable.searchOpen}
            setIsOpen={allDebtsTable.setSearchOpen}
          />
          <button type="button" className="btn btn-primary btn-small" onClick={onOpenAddModal}>
            <Plus size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
            <span>Add Debt</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div
          style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '8px 0' }}
          aria-busy="true"
          aria-label="Loading debts"
        >
          <div className="skeleton" style={{ height: 38, width: '100%' }} />
          <div className="skeleton" style={{ height: 48, width: '100%' }} />
          <div className="skeleton" style={{ height: 48, width: '100%' }} />
          <div className="skeleton" style={{ height: 48, width: '100%' }} />
        </div>
      ) : debts.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <CheckCircle2 size={32} strokeWidth={1.5} aria-hidden="true" focusable="false" />
          </div>
          <h3>No debts recorded</h3>
          <p>Add credit cards, loans, or mortgages to compare Snowball and Avalanche payoff plans.</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onOpenAddModal}
            style={{ marginTop: 12 }}
          >
            <Plus size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
            Add Debt
          </button>
        </div>
      ) : allDebtsTable.data.length === 0 ? (
        <div className="empty-state">
          <h3>No matching debts</h3>
          <p>No debts match &ldquo;{allDebtsTable.searchQuery}&rdquo;.</p>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => allDebtsTable.setSearchQuery('')}
            style={{ marginTop: 12 }}
          >
            Clear Search
          </button>
        </div>
      ) : (
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <TableHeader
                  label="Name"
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
                  label="Quality"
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
                  label="Min Payment"
                  sortKey="minimum_payment"
                  activeKey={allDebtsTable.sortKey}
                  activeDirection={allDebtsTable.sortDirection}
                  onClick={allDebtsTable.requestSort}
                  style={{ textAlign: 'right' }}
                />
                <TableHeader
                  label="Amount Due Now"
                  sortKey="amount_due_immediately"
                  activeKey={allDebtsTable.sortKey}
                  activeDirection={allDebtsTable.sortDirection}
                  onClick={allDebtsTable.requestSort}
                  style={{ textAlign: 'right' }}
                />
                <TableHeader
                  label="Monthly Interest"
                  sortKey="monthly_interest"
                  activeKey={allDebtsTable.sortKey}
                  activeDirection={allDebtsTable.sortDirection}
                  onClick={allDebtsTable.requestSort}
                  style={{ textAlign: 'right' }}
                />
                <TableHeader
                  label="This Month Strategy"
                  sortKey="payment_strategy"
                  activeKey={allDebtsTable.sortKey}
                  activeDirection={allDebtsTable.sortDirection}
                  onClick={allDebtsTable.requestSort}
                />
                <TableHeader
                  label="Calculated Payment"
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
              {allDebtsTable.data.map((d) => {
                const qualityInfo = QUALITY_CONFIG[d.debt_quality] || QUALITY_CONFIG.neutral;
                return (
                  <tr key={d.id}>
                    <td style={{ fontWeight: 600 }}>{d.name}</td>
                    <td>
                      <select
                        value={d.debt_type}
                        aria-label={`Debt type for ${d.name}`}
                        className="inline-table-select"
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
                      <span className={`badge ${qualityInfo.badgeClass}`}>
                        {d.debt_quality === 'good' ? (
                          <CheckCircle2
                            size={12}
                            strokeWidth={2.0}
                            aria-hidden="true"
                            focusable="false"
                          />
                        ) : d.debt_quality === 'bad' ? (
                          <XCircle
                            size={12}
                            strokeWidth={2.0}
                            aria-hidden="true"
                            focusable="false"
                          />
                        ) : (
                          <AlertTriangle
                            size={12}
                            strokeWidth={2.0}
                            aria-hidden="true"
                            focusable="false"
                          />
                        )}
                        <span>{qualityInfo.label}</span>
                      </span>
                    </td>
                    <td className="amount">
                      <InlineEdit
                        value={d.balance}
                        onSave={async (v) => {
                          await onUpdateDebt(d.id, { balance: Number(v) });
                        }}
                      />
                    </td>
                    <td className="amount">
                      <InlineEdit
                        value={d.interest_rate}
                        format="percent"
                        onSave={async (v) => {
                          await onUpdateDebt(d.id, { interest_rate: Number(v) });
                        }}
                      />
                    </td>
                    <td className="amount">
                      <InlineEdit
                        value={d.minimum_payment}
                        onSave={async (v) => {
                          await onUpdateDebt(d.id, { minimum_payment: Number(v) });
                        }}
                      />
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
                        onSave={async (v) => {
                          await onUpdateDebt(d.id, {
                            amount_due_immediately: Number(v) || 0,
                          });
                        }}
                      />
                    </td>
                    <td className="amount" style={{ color: 'var(--as-status-warning)' }}>
                      {fmt((Number(d.balance) * Number(d.interest_rate)) / 100 / 12)}
                    </td>
                    <td>
                      <select
                        value={d.payment_strategy || 'minimum'}
                        aria-label={`Monthly payment strategy for ${d.name}`}
                        className="inline-table-select"
                        onChange={async (e) => {
                          await onUpdateDebt(d.id, { payment_strategy: e.target.value });
                        }}
                        style={{
                          color: (() => {
                            const s = PAYMENT_STRATEGIES.find(
                              (p) => p.value === (d.payment_strategy || 'minimum')
                            );
                            return s ? s.color : 'var(--as-text-primary)';
                          })(),
                          fontWeight: 600,
                          minWidth: 132,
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
                        style={{
                          fontWeight: 700,
                          color: (() => {
                            const s = d.payment_strategy || 'minimum';
                            if (s === 'payoff_plan') return 'var(--as-status-info)';
                            if (s === 'due_now') return 'var(--as-status-error)';
                            return 'var(--as-status-warning)';
                          })(),
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'flex-end',
                          gap: 5,
                        }}
                        title={
                          d.payment_strategy === 'payoff_plan' && !committedPlan
                            ? 'Commit a payoff plan below to lock in target payments'
                            : `Strategy: ${d.payment_strategy || 'minimum'}`
                        }
                      >
                        {d.payment_strategy === 'payoff_plan' && !committedPlan && (
                          <AlertTriangle
                            size={14}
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
                          <div className="tooltip-wrapper">
                            <a
                              href={d.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="icon-action-btn"
                              aria-label={`Visit payment site for ${d.name}`}
                            >
                              <ExternalLink
                                size={14}
                                strokeWidth={2.0}
                                aria-hidden="true"
                                focusable="false"
                              />
                            </a>
                            <div className="tooltip-bubble" role="tooltip">
                              <span>Visit payment site</span>
                            </div>
                          </div>
                        )}
                        <div className="tooltip-wrapper">
                          <button
                            type="button"
                            className="icon-action-btn"
                            onClick={() => onOpenLinkModal(d)}
                            aria-label={`Edit payment link for ${d.name}`}
                          >
                            <Link2
                              size={14}
                              strokeWidth={2.0}
                              aria-hidden="true"
                              focusable="false"
                              style={{
                                color: d.url ? 'var(--as-status-info)' : undefined,
                              }}
                            />
                          </button>
                          <div className="tooltip-bubble" role="tooltip">
                            <span>{d.url ? 'Edit payment link' : 'Add payment link'}</span>
                          </div>
                        </div>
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
          </table>
        </div>
      )}
    </div>
  );
}
