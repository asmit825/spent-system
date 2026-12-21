// Read-only freeze-frame panels rendering a saved daily snapshot's summary KPIs, accounts, income, bills, and debts.
'use client';

import { useState } from 'react';
import {
  ArrowDownLeft,
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  Landmark,
  Receipt,
  Search,
} from 'lucide-react';
import type { SnapshotPayload } from '@/app/lib/snapshots';
import { fmtFull, formatDebtTierLabel, formatPayDate } from '../hooks/useSandboxMonth';

interface SnapshotDetailPanelsProps {
  payload: SnapshotPayload;
}

export default function SnapshotDetailPanels({ payload }: SnapshotDetailPanelsProps) {
  const [showAllAccounts, setShowAllAccounts] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [hidePaid, setHidePaid] = useState(false);

  const { summary, accounts, income_items: incomeItems, bills, debts, adhoc_items: adhocItems } = payload;

  const totalBillPool = Math.max(1, summary.totalObligations);
  const paidPct = Math.round((summary.totalPaidObligations / totalBillPool) * 100);
  const remainingPct = Math.max(0, 100 - paidPct);

  const hiddenAccountCount = accounts.filter((a) => !a.visible).length;
  const displayAccounts = showAllAccounts ? accounts : accounts.filter((a) => a.visible);

  const sumOpen = displayAccounts.reduce((s, a) => s + a.startingBalance, 0);
  const sumIn = displayAccounts.reduce((s, a) => s + a.incomingTotal, 0);
  const sumPaid = displayAccounts.reduce((s, a) => s + a.paidDeductions, 0);
  const sumDue = displayAccounts.reduce((s, a) => s + a.pendingDeductions, 0);
  const sumSafe = displayAccounts.reduce((s, a) => s + a.currentSafeBalance, 0);
  const sumEnd = displayAccounts.reduce((s, a) => s + a.projectedEndBalance, 0);

  const query = searchQuery.trim().toLowerCase();
  const filteredBills = bills.filter((b) => {
    if (hidePaid && b.isPaid) return false;
    if (query && !b.name.toLowerCase().includes(query) && !b.category.toLowerCase().includes(query)) {
      return false;
    }
    return true;
  });
  const filteredDebts = debts.filter((d) => {
    if (hidePaid && d.isPaid) return false;
    if (query && !d.name.toLowerCase().includes(query) && !d.category.toLowerCase().includes(query)) {
      return false;
    }
    return true;
  });

  const billCategories = Array.from(new Set(filteredBills.map((b) => b.category)));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* 1. Freeze-Frame Execution Progress & Burn Bar */}
      <div
        style={{
          background: 'var(--as-bg-surface)',
          border: '1px solid var(--as-border-subtle)',
          borderRadius: 'var(--as-radius-lg)',
          padding: '14px 18px',
        }}
      >
        <div className="tm-top-burn-grid">
          <div className="tm-top-burn-progress">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <CheckCircle2 size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" style={{ color: 'var(--as-accent-primary)' }} />
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--as-text-primary)', fontVariantNumeric: 'tabular-nums' }}>
                  {summary.paidObligationCount} of {summary.totalObligationCount} Bills Cleared ({paidPct}%)
                </span>
              </div>
              <span style={{ fontFamily: 'var(--as-font-mono)', fontVariantNumeric: 'tabular-nums', fontSize: '0.74rem', color: 'var(--as-text-secondary)' }}>
                {fmtFull(summary.totalPaidObligations)} / {fmtFull(summary.totalObligations)}
              </span>
            </div>

            <div
              role="progressbar"
              aria-valuenow={paidPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Captured bill clearance progress"
              style={{ height: 8, borderRadius: 4, background: 'var(--as-bg-base)', overflow: 'hidden', display: 'flex', gap: 2 }}
            >
              {paidPct > 0 && <div style={{ width: `${paidPct}%`, background: 'var(--as-status-success)', height: '100%' }} />}
              {remainingPct > 0 && <div style={{ width: `${remainingPct}%`, background: 'var(--as-border-strong)', height: '100%' }} />}
            </div>

            <div className="tm-top-burn-legend">
              <span style={{ color: summary.totalPaidObligations > 0.005 ? 'var(--as-status-success)' : 'var(--as-text-tertiary)' }}>
                Cleared: {fmtFull(summary.totalPaidObligations)}
              </span>
              <span style={{ color: summary.totalRemainingObligations > 0.005 ? 'var(--as-status-warning)' : 'var(--as-text-tertiary)' }}>
                Remaining: {fmtFull(summary.totalRemainingObligations)} ({summary.dueObligationCount})
              </span>
              <span style={{ color: 'var(--as-text-secondary)' }}>
                Debt Bal: {fmtFull(summary.totalDebtBalance)}
              </span>
            </div>
          </div>

          <div className="tm-top-burn-kpi">
            <div style={{ fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--as-status-warning)', marginBottom: 3, display: 'flex', alignItems: 'center', gap: 5 }}>
              <Clock size={12} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              Remaining To Pay
            </div>
            <div style={{ fontFamily: 'var(--as-font-mono)', fontVariantNumeric: 'tabular-nums', fontSize: '1.14rem', fontWeight: 700, color: summary.totalRemainingObligations > 0.005 ? 'var(--as-status-error)' : 'var(--as-text-tertiary)' }}>
              {summary.totalRemainingObligations > 0.005 ? `−${fmtFull(summary.totalRemainingObligations)}` : fmtFull(0)}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--as-text-tertiary)', marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>
              {summary.dueObligationCount} unpaid at capture
            </div>
          </div>

          <div className="tm-top-burn-kpi">
            <div style={{ fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--as-status-info)', marginBottom: 3, display: 'flex', alignItems: 'center', gap: 5 }}>
              <Briefcase size={12} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              Safe Cash At Capture
            </div>
            <div style={{ fontFamily: 'var(--as-font-mono)', fontVariantNumeric: 'tabular-nums', fontSize: '1.14rem', fontWeight: 700, color: summary.currentLiquidSafe >= 0 ? 'var(--as-accent-primary)' : 'var(--as-status-error)' }}>
              {fmtFull(summary.currentLiquidSafe)}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--as-text-tertiary)', marginTop: 2, fontFamily: 'var(--as-font-mono)', fontVariantNumeric: 'tabular-nums' }}>
              Month-End: {fmtFull(summary.monthEndProjected)}
            </div>
          </div>

          <div className="tm-top-burn-inbound">
            <div style={{ fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--as-status-success)', marginBottom: 3, display: 'flex', alignItems: 'center', gap: 5 }}>
              <ArrowDownLeft size={12} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              Inbound Capital
            </div>
            <div style={{ fontFamily: 'var(--as-font-mono)', fontVariantNumeric: 'tabular-nums', fontSize: '1.14rem', fontWeight: 700, color: summary.totalIncome > 0.005 ? 'var(--as-status-success)' : 'var(--as-text-tertiary)' }}>
              {summary.totalIncome > 0.005 ? `+${fmtFull(summary.totalIncome)}` : fmtFull(0)}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--as-text-tertiary)', marginTop: 2, fontFamily: 'var(--as-font-mono)', fontVariantNumeric: 'tabular-nums' }}>
              Received: {fmtFull(summary.incomeReceived)}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Freeze-Frame Account Safe Balances Matrix */}
      <div
        style={{
          background: 'var(--as-bg-surface)',
          border: '1px solid var(--as-border-subtle)',
          borderRadius: 'var(--as-radius-lg)',
          overflow: 'hidden',
        }}
      >
        <div className="tm-panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Landmark size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" style={{ color: 'var(--as-accent-primary)' }} />
            <span style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Bank Accounts ({displayAccounts.length})
            </span>
          </div>
          {hiddenAccountCount > 0 && (
            <button
              type="button"
              className="tm-touch-btn tm-cmd-btn"
              onClick={() => setShowAllAccounts((s) => !s)}
              aria-pressed={showAllAccounts}
            >
              {showAllAccounts ? (
                <Eye size={12} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              ) : (
                <EyeOff size={12} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              )}
              <span>{showAllAccounts ? 'Showing all banks' : `Hidden ${hiddenAccountCount} omitted`}</span>
            </button>
          )}
        </div>

        <div role="table" aria-label="Snapshot bank accounts">
          <div role="rowgroup">
            <div role="row" className="tm-acct-matrix-header">
              <div role="columnheader">BANK ACCOUNT</div>
              <div role="columnheader">TYPE</div>
              <div role="columnheader" style={{ textAlign: 'right' }}>OPENING BAL</div>
              <div role="columnheader" style={{ textAlign: 'right' }}>+ INBOUND</div>
              <div role="columnheader" style={{ textAlign: 'right' }}>− CLEARED</div>
              <div role="columnheader" style={{ textAlign: 'right' }}>− STILL DUE</div>
              <div role="columnheader" style={{ textAlign: 'right' }}>= SAFE NOW</div>
              <div role="columnheader" style={{ textAlign: 'right' }}>= END BUFFER</div>
            </div>
          </div>

          <div role="rowgroup">
            {displayAccounts.length === 0 ? (
              <div role="row" style={{ padding: '16px 18px', fontSize: '0.78rem', color: 'var(--as-text-secondary)' }}>
                <div role="cell">No bank accounts recorded in this snapshot.</div>
              </div>
            ) : (
              displayAccounts.map((a) => (
                <div key={a.id} role="row" className="tm-acct-matrix-row">
                  <div role="cell" className="tm-acct-cell-bank" style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--as-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {a.name}
                    </span>
                    {!a.visible && (
                      <span className="tm-snap-muted-pill">Hidden</span>
                    )}
                    <span className="tm-acct-mobile-badge">{a.account_type}</span>
                  </div>
                  <div role="cell" className="tm-acct-cell-type" style={{ fontSize: '0.6875rem', fontWeight: 600, letterSpacing: '0.04em', color: 'var(--as-text-tertiary)', textTransform: 'uppercase' }}>
                    {a.account_type}
                  </div>
                  <div role="cell" className="tm-acct-cell">
                    <span className="tm-mobile-label">OPENING BAL</span>
                    {fmtFull(a.startingBalance)}
                  </div>
                  <div role="cell" className="tm-acct-cell" style={{ color: a.incomingTotal > 0 ? 'var(--as-status-success)' : 'var(--as-text-tertiary)' }}>
                    <span className="tm-mobile-label">+ INBOUND</span>
                    +{fmtFull(a.incomingTotal)}
                  </div>
                  <div role="cell" className="tm-acct-cell" style={{ color: a.paidDeductions > 0 ? 'var(--as-text-secondary)' : 'var(--as-text-tertiary)' }}>
                    <span className="tm-mobile-label">− CLEARED</span>
                    −{fmtFull(a.paidDeductions)}
                  </div>
                  <div role="cell" className="tm-acct-cell" style={{ color: a.pendingDeductions > 0 ? 'var(--as-status-warning)' : 'var(--as-text-tertiary)' }}>
                    <span className="tm-mobile-label">− STILL DUE</span>
                    −{fmtFull(a.pendingDeductions)}
                  </div>
                  <div role="cell" className="tm-acct-cell" style={{ fontWeight: 700, color: a.currentSafeBalance >= 0 ? 'var(--as-accent-primary)' : 'var(--as-status-error)' }}>
                    <span className="tm-mobile-label">= SAFE NOW</span>
                    {fmtFull(a.currentSafeBalance)}
                  </div>
                  <div role="cell" className="tm-acct-cell" style={{ fontWeight: 700, color: a.projectedEndBalance >= 0 ? 'var(--as-text-primary)' : 'var(--as-status-error)' }}>
                    <span className="tm-mobile-label">= END BUFFER</span>
                    {fmtFull(a.projectedEndBalance)}
                  </div>
                </div>
              ))
            )}
          </div>

          {displayAccounts.length > 0 && (
            <div role="rowgroup">
              <div role="row" className="tm-acct-matrix-footer">
                <div role="cell" className="tm-acct-cell-bank" style={{ fontFamily: 'var(--as-font-body)', fontSize: '0.6875rem', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--as-text-secondary)' }}>
                  TOTAL ({displayAccounts.length})
                </div>
                <div role="cell" className="tm-acct-cell-type" />
                <div role="cell" className="tm-acct-cell"><span className="tm-mobile-label">OPENING BAL</span>{fmtFull(sumOpen)}</div>
                <div role="cell" className="tm-acct-cell" style={{ color: sumIn > 0 ? 'var(--as-status-success)' : 'var(--as-text-tertiary)' }}><span className="tm-mobile-label">+ INBOUND</span>+{fmtFull(sumIn)}</div>
                <div role="cell" className="tm-acct-cell" style={{ color: sumPaid > 0 ? 'var(--as-text-secondary)' : 'var(--as-text-tertiary)' }}><span className="tm-mobile-label">− CLEARED</span>−{fmtFull(sumPaid)}</div>
                <div role="cell" className="tm-acct-cell" style={{ color: sumDue > 0 ? 'var(--as-status-warning)' : 'var(--as-text-tertiary)' }}><span className="tm-mobile-label">− STILL DUE</span>−{fmtFull(sumDue)}</div>
                <div role="cell" className="tm-acct-cell" style={{ color: sumSafe >= 0 ? 'var(--as-accent-primary)' : 'var(--as-status-error)' }}><span className="tm-mobile-label">= SAFE NOW</span>{fmtFull(sumSafe)}</div>
                <div role="cell" className="tm-acct-cell" style={{ color: sumEnd >= 0 ? 'var(--as-text-primary)' : 'var(--as-status-error)' }}><span className="tm-mobile-label">= END BUFFER</span>{fmtFull(sumEnd)}</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. Recorded Inbound Deposits Strip */}
      {incomeItems.length > 0 && (
        <div className="tm-snap-strip-card">
          <div className="tm-panel-header">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              <ArrowDownLeft size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" style={{ color: 'var(--as-status-success)' }} />
              <span>Inbound Deposits ({incomeItems.filter((i) => i.isPaid).length}/{incomeItems.length} received)</span>
            </div>
          </div>
          <div className="tm-snap-income-grid">
            {incomeItems.map((inc) => (
              <div key={inc.id} className="tm-snap-income-item">
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                  <span className={`tm-snap-status-dot ${inc.isPaid ? 'is-paid' : ''}`} aria-hidden="true">
                    {inc.isPaid && <Check size={10} strokeWidth={2.4} focusable="false" />}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--as-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {inc.name}
                    </div>
                    <div style={{ fontSize: '0.6875rem', color: 'var(--as-text-tertiary)', fontFamily: 'var(--as-font-mono)', fontVariantNumeric: 'tabular-nums' }}>
                      {formatPayDate(inc.pay_date) || 'Scheduled'} · {inc.isPaid ? 'Received' : 'Pending'}
                    </div>
                  </div>
                </div>
                <span style={{ fontFamily: 'var(--as-font-mono)', fontVariantNumeric: 'tabular-nums', fontSize: '0.8rem', fontWeight: 700, color: inc.isPaid ? 'var(--as-status-success)' : 'var(--as-text-secondary)', flexShrink: 0 }}>
                  +{fmtFull(inc.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Filter bar for Bills & Debts */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div className="tm-search-box">
          <Search size={12} strokeWidth={2.0} aria-hidden="true" focusable="false" style={{ position: 'absolute', left: 8, color: 'var(--as-text-tertiary)' }} />
          <input
            type="text"
            className="tm-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter snapshot bills & debts..."
            aria-label="Filter snapshot bills and debts"
          />
        </div>
        <button
          type="button"
          className={`tm-touch-btn tm-cmd-btn ${hidePaid ? 'tm-cmd-btn-accent' : ''}`}
          onClick={() => setHidePaid((p) => !p)}
          aria-pressed={hidePaid}
        >
          <EyeOff size={12} strokeWidth={2.0} aria-hidden="true" focusable="false" />
          <span>{hidePaid ? 'Unpaid only' : 'Hide paid'}</span>
        </button>
      </div>

      {/* 5. Symmetrical 2-Column Bills & Debts Snapshot Ledger */}
      <div className="tm-ledger-split">
        <div className="tm-bills-panel">
          <div className="tm-panel-header">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.82rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              <Receipt size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" style={{ color: 'var(--as-accent-primary)' }} />
              <span>Bills ({bills.filter((b) => b.isPaid).length}/{bills.length})</span>
            </div>
            <span style={{ fontFamily: 'var(--as-font-mono)', fontVariantNumeric: 'tabular-nums', fontSize: '0.75rem', color: 'var(--as-text-secondary)' }}>
              {fmtFull(summary.expensesPaid)} / {fmtFull(summary.totalExpenses)}
            </span>
          </div>

          <div className="tm-snap-ledger-header">
            <div style={{ textAlign: 'center' }}>PAID</div>
            <div>BILL</div>
            <div>DUE</div>
            <div>ACCOUNT</div>
            <div style={{ textAlign: 'right' }}>AMOUNT</div>
          </div>

          {billCategories.length === 0 ? (
            <div style={{ padding: '20px 16px', textAlign: 'center', fontSize: '0.78rem', color: 'var(--as-text-secondary)' }}>
              {bills.length === 0 ? 'No recurring bills logged in this snapshot.' : 'No bills match the current filter.'}
            </div>
          ) : (
            billCategories.map((cat) => {
              const items = filteredBills.filter((b) => b.category === cat);
              const catTotal = items.reduce((s, b) => s + b.amount, 0);
              return (
                <div key={cat}>
                  <div className="tm-snap-cat-row">
                    <span>{cat}</span>
                    <span style={{ fontFamily: 'var(--as-font-mono)', fontVariantNumeric: 'tabular-nums' }}>
                      {items.filter((i) => i.isPaid).length}/{items.length} · {fmtFull(catTotal)}
                    </span>
                  </div>
                  {items.map((b) => (
                    <div key={b.id} className="tm-snap-ledger-row">
                      <div style={{ display: 'flex', justifyContent: 'center' }}>
                        <span
                          className={`tm-snap-status-dot ${b.isPaid ? 'is-paid' : ''}`}
                          aria-label={b.isPaid ? 'Paid' : 'Unpaid'}
                        >
                          {b.isPaid && <Check size={10} strokeWidth={2.4} aria-hidden="true" focusable="false" />}
                        </span>
                      </div>
                      <div style={{ minWidth: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className={b.isPaid ? 'tm-strikethrough' : ''} style={{ fontSize: '0.78rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {b.name}
                        </span>
                        {b.isOverridden && <span className="tm-snap-muted-pill">Edited</span>}
                      </div>
                      <div style={{ fontFamily: 'var(--as-font-mono)', fontVariantNumeric: 'tabular-nums', fontSize: '0.72rem', color: 'var(--as-text-secondary)' }}>
                        {b.dueLabel || `Day ${b.dueDay}`}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--as-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {b.accountName}
                      </div>
                      <div className={b.isPaid ? 'tm-strikethrough' : ''} style={{ textAlign: 'right', fontFamily: 'var(--as-font-mono)', fontVariantNumeric: 'tabular-nums', fontSize: '0.78rem', fontWeight: 600 }}>
                        {fmtFull(b.amount)}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })
          )}
        </div>

        <div className="tm-debts-panel">
          <div className="tm-panel-header">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.82rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              <CreditCard size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" style={{ color: 'var(--as-status-warning)' }} />
              <span>Debts ({debts.filter((d) => d.isPaid).length}/{debts.length})</span>
            </div>
            <span style={{ fontFamily: 'var(--as-font-mono)', fontVariantNumeric: 'tabular-nums', fontSize: '0.75rem', color: 'var(--as-text-secondary)' }}>
              {fmtFull(summary.debtsPaid)} / {fmtFull(summary.totalDebtPayments)}
            </span>
          </div>

          <div className="tm-snap-ledger-header">
            <div style={{ textAlign: 'center' }}>PAID</div>
            <div>CREDITOR / BAL</div>
            <div>DUE</div>
            <div>ACCOUNT</div>
            <div style={{ textAlign: 'right' }}>PAY / TIER</div>
          </div>

          {filteredDebts.length === 0 ? (
            <div style={{ padding: '20px 16px', textAlign: 'center', fontSize: '0.78rem', color: 'var(--as-text-secondary)' }}>
              {debts.length === 0 ? 'No active debts logged in this snapshot.' : 'No debts match the current filter.'}
            </div>
          ) : (
            filteredDebts.map((d) => (
              <div key={d.id} className="tm-snap-ledger-row">
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <span
                    className={`tm-snap-status-dot ${d.isPaid ? 'is-paid' : ''}`}
                    aria-label={d.isPaid ? 'Paid' : 'Unpaid'}
                  >
                    {d.isPaid && <Check size={10} strokeWidth={2.4} aria-hidden="true" focusable="false" />}
                  </span>
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className={d.isPaid ? 'tm-strikethrough' : ''} style={{ fontSize: '0.78rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {d.name}
                  </div>
                  <div style={{ fontSize: '0.6875rem', color: 'var(--as-text-tertiary)', fontFamily: 'var(--as-font-mono)', fontVariantNumeric: 'tabular-nums' }}>
                    Bal {fmtFull(d.debtBalance)} · {d.interestRate.toFixed(2)}% APR
                  </div>
                </div>
                <div style={{ fontFamily: 'var(--as-font-mono)', fontVariantNumeric: 'tabular-nums', fontSize: '0.72rem', color: 'var(--as-text-secondary)' }}>
                  {d.dueLabel || `Day ${d.dueDay}`}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--as-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {d.accountName}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className={d.isPaid ? 'tm-strikethrough' : ''} style={{ fontFamily: 'var(--as-font-mono)', fontVariantNumeric: 'tabular-nums', fontSize: '0.78rem', fontWeight: 700 }}>
                    {fmtFull(d.amount)}
                  </div>
                  <span className="tm-snap-muted-pill">{formatDebtTierLabel(d.activeTier)}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 6. Ad-hoc Items (if any were logged at capture time) */}
      {adhocItems.length > 0 && (
        <div className="tm-snap-strip-card">
          <div className="tm-panel-header">
            <span style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Ad-Hoc Items ({adhocItems.length})
            </span>
          </div>
          <div className="tm-snap-income-grid">
            {adhocItems.map((item) => (
              <div key={item.id} className="tm-snap-income-item">
                <span className={item.isPaid ? 'tm-strikethrough' : ''} style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                  {item.name}
                </span>
                <span style={{ fontFamily: 'var(--as-font-mono)', fontVariantNumeric: 'tabular-nums', fontSize: '0.78rem', fontWeight: 600 }}>
                  {fmtFull(item.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
