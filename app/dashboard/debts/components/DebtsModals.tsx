// Add Debt, Plan Bonus, Website Link modals and Bonus Allocation result card for the Debts route.

import { BarChart3, Link as LinkIcon, Target, X, Zap } from 'lucide-react';
import {
  BonusFormState,
  BonusPlanResult,
  Debt,
  DEBT_TYPES,
  DebtFormState,
  fmt,
  PAYMENT_STRATEGIES,
} from '../types';

interface DebtsModalsProps {
  debts: Debt[];
  submitting: boolean;
  bonusPlan: BonusPlanResult | null;
  onDismissBonusPlan: () => void;
  showModal: boolean;
  onCloseModal: () => void;
  form: DebtFormState;
  setForm: (next: DebtFormState) => void;
  updateForm: (updates: Partial<DebtFormState>) => void;
  onSubmitDebt: (e: React.FormEvent) => Promise<void>;
  showBonusModal: boolean;
  onCloseBonusModal: () => void;
  bonusForm: BonusFormState;
  setBonusForm: (next: BonusFormState) => void;
  onSubmitBonus: (e: React.FormEvent) => Promise<void>;
  showLinkModal: boolean;
  linkModalDebt: Debt | null;
  linkModalUrl: string;
  setLinkModalUrl: (url: string) => void;
  onCloseLinkModal: () => void;
  onSubmitLink: (e: React.FormEvent) => Promise<void>;
}

export default function DebtsModals({
  debts,
  submitting,
  bonusPlan,
  onDismissBonusPlan,
  showModal,
  onCloseModal,
  form,
  setForm,
  updateForm,
  onSubmitDebt,
  showBonusModal,
  onCloseBonusModal,
  bonusForm,
  setBonusForm,
  onSubmitBonus,
  showLinkModal,
  linkModalDebt,
  linkModalUrl,
  setLinkModalUrl,
  onCloseLinkModal,
  onSubmitLink,
}: DebtsModalsProps) {
  return (
    <>
      {bonusPlan && (
        <div className="card section">
          <div className="card-header">
            <h3>
              <Target
                size={16}
                strokeWidth={2.0}
                aria-hidden="true"
                focusable="false"
                style={{ color: 'var(--as-text-secondary)' }}
              />
              <span>Bonus Allocation Plan</span>
            </h3>
            <div className="card-header-actions">
              <button
                type="button"
                className="icon-action-btn"
                onClick={onDismissBonusPlan}
                aria-label="Dismiss bonus allocation plan"
              >
                <X size={16} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              </button>
            </div>
          </div>
          <p style={{ color: 'var(--as-text-secondary)', marginBottom: 16 }}>
            <span className="tabular-nums" style={{ fontFamily: 'var(--as-font-mono)' }}>
              {fmt(bonusPlan.total_amount)}
            </span>{' '}
            bonus using <strong>{bonusPlan.strategy}</strong> strategy:
          </p>
          {bonusPlan.allocations.map((a, i) => {
            const debt = debts.find((d) => d.id === a.reference_id);
            return (
              <div
                key={i}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '10px 0',
                  borderBottom: '1px solid var(--as-border-subtle)',
                }}
              >
                <span>
                  {i + 1}. {debt?.name || 'Unknown'}
                </span>
                <span
                  className="amount"
                  style={{ color: 'var(--as-status-success)', fontWeight: 700 }}
                >
                  {fmt(a.amount)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={onCloseModal}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-debt-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="add-debt-modal-title">Add Debt</h3>
            <form onSubmit={onSubmitDebt}>
              <div className="form-group">
                <label htmlFor="debt-name">Name</label>
                <input
                  id="debt-name"
                  required
                  value={form.name}
                  onChange={(e) => updateForm({ name: e.target.value })}
                  placeholder="e.g. Chase Sapphire, Honda Civic"
                />
              </div>
              <div className="form-group">
                <label htmlFor="debt-type">Debt Type</label>
                <select
                  id="debt-type"
                  required
                  value={form.debt_type}
                  onChange={(e) => updateForm({ debt_type: e.target.value })}
                >
                  {DEBT_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="debt-balance">Balance</label>
                  <div className="input-unit-wrap">
                    <span className="input-unit-left" aria-hidden="true">
                      $
                    </span>
                    <input
                      id="debt-balance"
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      placeholder="0.00"
                      className="has-unit-left"
                      value={form.balance}
                      onChange={(e) => updateForm({ balance: e.target.value })}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label htmlFor="debt-apr">APR</label>
                  <div className="input-unit-wrap">
                    <input
                      id="debt-apr"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      className="has-unit-right"
                      value={form.interest_rate}
                      onChange={(e) => updateForm({ interest_rate: e.target.value })}
                    />
                    <span className="input-unit-right" aria-hidden="true">
                      %
                    </span>
                  </div>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="debt-min-payment">
                    Minimum Payment
                    {form.debt_type === 'credit_card' && (
                      <span
                        style={{
                          color: 'var(--as-status-info)',
                          fontSize: '0.75rem',
                          fontWeight: 400,
                          marginLeft: 6,
                        }}
                      >
                        (auto-calculated)
                      </span>
                    )}
                  </label>
                  <div className="input-unit-wrap">
                    <span className="input-unit-left" aria-hidden="true">
                      $
                    </span>
                    <input
                      id="debt-min-payment"
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      placeholder="0.00"
                      className="has-unit-left"
                      value={form.minimum_payment}
                      onChange={(e) => setForm({ ...form, minimum_payment: e.target.value })}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label htmlFor="debt-due-day">Due Day</label>
                  <input
                    id="debt-due-day"
                    type="number"
                    min="1"
                    max="31"
                    value={form.due_day_of_month}
                    onChange={(e) => setForm({ ...form, due_day_of_month: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label
                  htmlFor="debt-due-now"
                  style={{ display: 'flex', alignItems: 'center', gap: 4 }}
                >
                  <Zap size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
                  Amount Due Now
                </label>
                <div className="input-unit-wrap">
                  <span className="input-unit-left" aria-hidden="true">
                    $
                  </span>
                  <input
                    id="debt-due-now"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    className="has-unit-left"
                    value={form.amount_due_immediately}
                    onChange={(e) => setForm({ ...form, amount_due_immediately: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="debt-url">Website Direct Link</label>
                <input
                  id="debt-url"
                  type="url"
                  value={form.url}
                  onChange={(e) => setForm({ ...form, url: e.target.value })}
                  placeholder="e.g. https://www.chase.com"
                />
              </div>
              <div className="form-group">
                <label
                  htmlFor="debt-strategy"
                  style={{ display: 'flex', alignItems: 'center', gap: 4 }}
                >
                  <BarChart3 size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
                  This Month Payment Strategy
                </label>
                <select
                  id="debt-strategy"
                  value={form.payment_strategy}
                  onChange={(e) => setForm({ ...form, payment_strategy: e.target.value })}
                >
                  {PAYMENT_STRATEGIES.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <div style={{ fontSize: '0.75rem', color: 'var(--as-text-secondary)', marginTop: 6 }}>
                  Minimum uses the standard minimum payment, Due Now uses Amount Due Now, and Payoff
                  Plan uses your committed plan payment.
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={onCloseModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Add Debt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBonusModal && (
        <div className="modal-overlay" onClick={onCloseBonusModal}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bonus-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="bonus-modal-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Target size={16} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              Plan Bonus Allocation
            </h3>
            <p style={{ color: 'var(--as-text-secondary)', fontSize: '0.85rem', marginBottom: 16 }}>
              Enter a bonus amount to compute the optimal allocation across active debts.
            </p>
            <form onSubmit={onSubmitBonus}>
              <div className="form-group">
                <label htmlFor="bonus-amount">Bonus Amount</label>
                <div className="input-unit-wrap">
                  <span className="input-unit-left" aria-hidden="true">
                    $
                  </span>
                  <input
                    id="bonus-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="0.00"
                    className="has-unit-left"
                    value={bonusForm.total_amount}
                    onChange={(e) => setBonusForm({ ...bonusForm, total_amount: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="bonus-strategy">Strategy</label>
                <select
                  id="bonus-strategy"
                  value={bonusForm.strategy}
                  onChange={(e) => setBonusForm({ ...bonusForm, strategy: e.target.value })}
                >
                  <option value="snowball">Snowball (smallest first)</option>
                  <option value="avalanche">Avalanche (highest APR first)</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="bonus-notes">Notes</label>
                <input
                  id="bonus-notes"
                  value={bonusForm.notes}
                  onChange={(e) => setBonusForm({ ...bonusForm, notes: e.target.value })}
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={onCloseBonusModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Generating...' : 'Generate Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showLinkModal && (
        <div className="modal-overlay" onClick={onCloseLinkModal}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="link-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="link-modal-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <LinkIcon size={16} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              Website Link for {linkModalDebt?.name}
            </h3>
            <p style={{ color: 'var(--as-text-secondary)', fontSize: '0.85rem', marginBottom: 16 }}>
              Configure a direct shortcut to this account&apos;s online payment portal.
            </p>
            <form onSubmit={onSubmitLink}>
              <div className="form-group">
                <label htmlFor="link-modal-url">Website URL</label>
                <input
                  id="link-modal-url"
                  type="url"
                  value={linkModalUrl}
                  onChange={(e) => setLinkModalUrl(e.target.value)}
                  placeholder="e.g. https://www.chase.com"
                  required={false}
                  autoFocus
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={onCloseLinkModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
