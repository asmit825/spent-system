// Historical Snapshots full-width list view that opens into a full-width read-only snapshot freeze-frame.
'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  History,
  Mountain,
  RefreshCw,
  Snowflake,
  X,
} from 'lucide-react';
import DeleteButton from '../../components/DeleteButton';
import { MONTH_NAMES, fmtFull } from '../hooks/useSandboxMonth';
import {
  formatSnapshotDateLabel,
  formatSnapshotTimeLabel,
} from '../hooks/useMonthSnapshots';
import SnapshotDetailPanels from './SnapshotDetailPanels';

interface SnapshotHistoryViewProps {
  snapshotsState: ReturnType<typeof import('../hooks/useMonthSnapshots').useMonthSnapshots>;
  disabled: boolean;
  viewMonth: number;
  viewYear: number;
  onCaptureNow: () => void;
}

function formatSignedDelta(delta: number, invertPositive = false): { text: string; color: string } {
  if (Math.abs(delta) < 0.005) {
    return { text: '$0.00', color: 'var(--as-text-tertiary)' };
  }
  const positive = delta > 0;
  const good = invertPositive ? !positive : positive;
  return {
    text: `${positive ? '+' : '−'}${fmtFull(Math.abs(delta))}`,
    color: good ? 'var(--as-status-success)' : 'var(--as-status-error)',
  };
}

export default function SnapshotHistoryView({
  snapshotsState,
  disabled,
  viewMonth,
  viewYear,
  onCaptureNow,
}: SnapshotHistoryViewProps) {
  const {
    snapshots,
    loadingList,
    listError,
    selectedId,
    selectedDetail,
    loadingDetail,
    detailError,
    capturing,
    loadList: onRetryList,
    selectSnapshot: onSelectSnapshot,
    closeSnapshot: onCloseSnapshot,
    updateNote: onUpdateNote,
    deleteSnapshot: onDeleteSnapshot,
  } = snapshotsState;

  const [scope, setScope] = useState<'all' | 'month'>('all');
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const monthFiltered = snapshots.filter(
    (s) => s.view_month === viewMonth && s.view_year === viewYear
  );
  const visibleSnapshots = scope === 'month' ? monthFiltered : snapshots;

  const openIndex = selectedId ? visibleSnapshots.findIndex((s) => s.id === selectedId) : -1;
  const openedSummary = openIndex >= 0 ? visibleSnapshots[openIndex] : null;
  const newerSummary = openIndex > 0 ? visibleSnapshots[openIndex - 1] : null;
  const olderSummary =
    openIndex >= 0 && openIndex + 1 < visibleSnapshots.length
      ? visibleSnapshots[openIndex + 1]
      : null;

  const openedDetail =
    openedSummary && selectedDetail && selectedDetail.id === openedSummary.id
      ? selectedDetail
      : null;

  const handleStartEditNote = () => {
    setNoteDraft(openedSummary?.note || '');
    setEditingNote(true);
  };

  const handleSaveNote = async () => {
    if (!openedSummary || savingNote) return;
    setSavingNote(true);
    await onUpdateNote(openedSummary.id, noteDraft);
    setSavingNote(false);
    setEditingNote(false);
  };

  if (loadingList && snapshots.length === 0) {
    return (
      <div className="tm-snap-shell" role="status" aria-busy="true" aria-label="Loading historical snapshots">
        <div className="skeleton" style={{ height: 48, borderRadius: 'var(--as-radius-md)' }} />
        <div className="skeleton" style={{ height: 280, borderRadius: 'var(--as-radius-lg)' }} />
      </div>
    );
  }

  if (listError && snapshots.length === 0) {
    return (
      <div className="tm-snap-empty-card" role="alert">
        <AlertTriangle size={22} strokeWidth={2.0} aria-hidden="true" focusable="false" style={{ color: 'var(--as-status-error)' }} />
        <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--as-text-primary)' }}>
          Historical snapshots unavailable
        </div>
        <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--as-text-secondary)', maxWidth: '48ch' }}>
          {listError}
        </p>
        <button type="button" className="btn btn-primary btn-small" onClick={onRetryList}>
          <RefreshCw size={13} strokeWidth={2.0} aria-hidden="true" focusable="false" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  if (snapshots.length === 0) {
    return (
      <div className="tm-snap-empty-card">
        <Camera size={26} strokeWidth={2.0} aria-hidden="true" focusable="false" style={{ color: 'var(--as-accent-primary)' }} />
        <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--as-text-primary)' }}>
          No historical snapshots recorded yet
        </div>
        <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--as-text-secondary)', maxWidth: '52ch', lineHeight: 1.55 }}>
          Snapshots are strictly manual. Click the camera button in the top bar after logging changes to freeze bank balances, inbound deposits, fixed bills, and debts for future reference.
        </p>
        <button
          type="button"
          className="btn btn-primary btn-small"
          disabled={capturing || disabled}
          onClick={onCaptureNow}
        >
          <Camera size={14} strokeWidth={2.0} aria-hidden="true" focusable="false" />
          <span>{capturing ? 'Capturing...' : 'Capture First Snapshot'}</span>
        </button>
      </div>
    );
  }

  // Opened Snapshot: Full-Width Freeze-Frame Detail (list is hidden)
  if (openedSummary) {
    const safeDelta = olderSummary
      ? formatSignedDelta(openedSummary.current_safe_cash - olderSummary.current_safe_cash)
      : null;
    const debtDelta = olderSummary
      ? formatSignedDelta(openedSummary.total_debt_balance - olderSummary.total_debt_balance, true)
      : null;
    const bankDelta = olderSummary
      ? formatSignedDelta(openedSummary.total_balance - olderSummary.total_balance)
      : null;
    const clearedDelta = olderSummary ? openedSummary.paid_count - olderSummary.paid_count : null;

    return (
      <div className="tm-snap-shell">
        <div className="tm-snap-detail-banner">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-small tm-touch-btn"
                onClick={() => {
                  setEditingNote(false);
                  onCloseSnapshot();
                }}
                aria-label="Back to all recorded snapshots"
              >
                <ArrowLeft size={13} strokeWidth={2.0} aria-hidden="true" focusable="false" />
                <span>Back to Snapshots</span>
              </button>

              <span className="tm-snap-readonly-badge">Read-Only Snapshot</span>
              <span style={{ fontFamily: 'var(--as-font-heading)', fontSize: '1rem', fontWeight: 700, color: 'var(--as-text-primary)' }}>
                {formatSnapshotDateLabel(openedSummary.snapshot_date)}
              </span>
              <span style={{ fontFamily: 'var(--as-font-mono)', fontVariantNumeric: 'tabular-nums', fontSize: '0.75rem', color: 'var(--as-text-secondary)' }}>
                {formatSnapshotTimeLabel(openedSummary.captured_at)}
              </span>
              <span className="tm-snap-muted-pill">
                {MONTH_NAMES[openedSummary.view_month - 1]} {openedSummary.view_year}
              </span>
              {openedDetail?.payload.committed_plan && (
                <span className="tm-snap-muted-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  {openedDetail.payload.committed_plan.strategy === 'snowball' ? (
                    <Snowflake size={11} strokeWidth={2.0} aria-hidden="true" focusable="false" style={{ color: 'var(--as-status-info)' }} />
                  ) : (
                    <Mountain size={11} strokeWidth={2.0} aria-hidden="true" focusable="false" style={{ color: 'var(--as-accent-primary)' }} />
                  )}
                  <span>
                    {openedDetail.payload.committed_plan.strategy === 'snowball' ? 'Snowball' : 'Avalanche'}
                  </span>
                </span>
              )}
            </div>

            {editingNote ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  className="tm-snap-note-input"
                  value={noteDraft}
                  maxLength={240}
                  placeholder="Add a note for this snapshot (e.g. Paid rent and Chase)..."
                  aria-label="Snapshot note"
                  onChange={(e) => setNoteDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveNote();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      setEditingNote(false);
                    }
                  }}
                  autoFocus
                />
                <button
                  type="button"
                  className="btn btn-primary btn-small"
                  disabled={savingNote}
                  onClick={handleSaveNote}
                >
                  <Check size={12} strokeWidth={2.0} aria-hidden="true" focusable="false" />
                  <span>Save</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => setEditingNote(false)}
                  aria-label="Cancel note edit"
                >
                  <X size={12} strokeWidth={2.0} aria-hidden="true" focusable="false" />
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '0.76rem', color: openedSummary.note ? 'var(--as-text-secondary)' : 'var(--as-text-tertiary)' }}>
                  {openedSummary.note || 'No note attached to this snapshot.'}
                </span>
                <button
                  type="button"
                  className="tm-row-icon-btn"
                  onClick={handleStartEditNote}
                  aria-label="Edit snapshot note"
                  title="Edit snapshot note"
                >
                  <Edit3 size={12} strokeWidth={2.0} aria-hidden="true" focusable="false" />
                </button>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, flexWrap: 'wrap' }}>
            {visibleSnapshots.length > 1 && (
              <div className="tm-seg" role="group" aria-label="Navigate adjacent snapshots">
                <button
                  type="button"
                  className="tm-touch-btn tm-seg-btn"
                  disabled={!olderSummary}
                  onClick={() => {
                    if (olderSummary) {
                      setEditingNote(false);
                      onSelectSnapshot(olderSummary.id);
                    }
                  }}
                  aria-label="Open previous older snapshot"
                  title={olderSummary ? `Older: ${formatSnapshotDateLabel(olderSummary.snapshot_date)}` : 'Oldest snapshot'}
                  style={{ opacity: olderSummary ? 1 : 0.4, cursor: olderSummary ? 'pointer' : 'not-allowed' }}
                >
                  <ChevronLeft size={13} strokeWidth={2.0} aria-hidden="true" focusable="false" />
                  <span>Older</span>
                </button>
                <button
                  type="button"
                  className="tm-touch-btn tm-seg-btn"
                  disabled={!newerSummary}
                  onClick={() => {
                    if (newerSummary) {
                      setEditingNote(false);
                      onSelectSnapshot(newerSummary.id);
                    }
                  }}
                  aria-label="Open next newer snapshot"
                  title={newerSummary ? `Newer: ${formatSnapshotDateLabel(newerSummary.snapshot_date)}` : 'Newest snapshot'}
                  style={{ opacity: newerSummary ? 1 : 0.4, cursor: newerSummary ? 'pointer' : 'not-allowed' }}
                >
                  <span>Newer</span>
                  <ChevronRight size={13} strokeWidth={2.0} aria-hidden="true" focusable="false" />
                </button>
              </div>
            )}

            <DeleteButton
              onDelete={() => onDeleteSnapshot(openedSummary.id)}
              ariaLabel={`Delete snapshot from ${formatSnapshotDateLabel(openedSummary.snapshot_date)}`}
            />
          </div>
        </div>

        {olderSummary && safeDelta && debtDelta && bankDelta && clearedDelta !== null && (
          <div className="tm-snap-delta-bar" aria-label="Changes compared to previous snapshot">
            <span className="tm-snap-delta-label">
              Delta vs {formatSnapshotDateLabel(olderSummary.snapshot_date)}
            </span>
            <div className="tm-snap-delta-chips">
              <span>
                Safe Cash: <strong style={{ color: safeDelta.color }}>{safeDelta.text}</strong>
              </span>
              <span>
                Banks: <strong style={{ color: bankDelta.color }}>{bankDelta.text}</strong>
              </span>
              <span>
                Debt Bal: <strong style={{ color: debtDelta.color }}>{debtDelta.text}</strong>
              </span>
              <span>
                Cleared:{' '}
                <strong
                  style={{
                    color:
                      clearedDelta > 0
                        ? 'var(--as-status-success)'
                        : clearedDelta < 0
                        ? 'var(--as-status-warning)'
                        : 'var(--as-text-tertiary)',
                  }}
                >
                  {clearedDelta > 0 ? `+${clearedDelta}` : String(clearedDelta)}
                </strong>
              </span>
            </div>
          </div>
        )}

        {loadingDetail && !openedDetail ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }} role="status" aria-busy="true">
            <div className="skeleton" style={{ height: 84, borderRadius: 'var(--as-radius-lg)' }} />
            <div className="skeleton" style={{ height: 180, borderRadius: 'var(--as-radius-lg)' }} />
            <div className="skeleton" style={{ height: 220, borderRadius: 'var(--as-radius-lg)' }} />
          </div>
        ) : detailError && !openedDetail ? (
          <div className="tm-snap-empty-card" role="alert">
            <AlertTriangle size={20} strokeWidth={2.0} aria-hidden="true" focusable="false" style={{ color: 'var(--as-status-error)' }} />
            <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--as-text-primary)' }}>
              {detailError}
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => onSelectSnapshot(openedSummary.id)}
            >
              Retry
            </button>
          </div>
        ) : openedDetail ? (
          <SnapshotDetailPanels payload={openedDetail.payload} />
        ) : null}
      </div>
    );
  }

  // Default: Full-Width Snapshots Index List
  return (
    <div className="tm-snap-shell">
      <div className="tm-snap-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.86rem', fontWeight: 700, color: 'var(--as-text-primary)' }}>
            <History size={15} strokeWidth={2.0} aria-hidden="true" focusable="false" style={{ color: 'var(--as-accent-primary)' }} />
            <span>Historical Snapshots</span>
          </div>

          <div className="tm-seg" role="group" aria-label="Filter snapshots by time scope">
            <button
              type="button"
              className={`tm-touch-btn tm-seg-btn ${scope === 'all' ? 'tm-seg-btn-active' : ''}`}
              aria-pressed={scope === 'all'}
              onClick={() => setScope('all')}
            >
              All Dates ({snapshots.length})
            </button>
            <button
              type="button"
              className={`tm-touch-btn tm-seg-btn ${scope === 'month' ? 'tm-seg-btn-active' : ''}`}
              aria-pressed={scope === 'month'}
              onClick={() => setScope('month')}
            >
              {MONTH_NAMES[viewMonth - 1]} {viewYear} ({monthFiltered.length})
            </button>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-small tm-touch-btn"
          disabled={capturing || disabled}
          onClick={onCaptureNow}
        >
          <Camera size={13} strokeWidth={2.0} aria-hidden="true" focusable="false" />
          <span>{capturing ? 'Capturing...' : 'Capture Snapshot Now'}</span>
        </button>
      </div>

      {visibleSnapshots.length === 0 ? (
        <div className="tm-snap-empty-card">
          <Calendar size={22} strokeWidth={2.0} aria-hidden="true" focusable="false" style={{ color: 'var(--as-text-tertiary)' }} />
          <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--as-text-primary)' }}>
            No snapshots saved for {MONTH_NAMES[viewMonth - 1]} {viewYear}
          </div>
          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--as-text-secondary)' }}>
            Switch to All Dates to inspect earlier captures, or capture a snapshot for this month.
          </p>
          <button type="button" className="btn btn-secondary btn-small" onClick={() => setScope('all')}>
            View All Dates ({snapshots.length})
          </button>
        </div>
      ) : (
        <div className="tm-snap-list-card" role="region" aria-label="Recorded snapshot days">
          <div className="tm-snap-list-header" aria-hidden="true">
            <div>CAPTURED</div>
            <div>LEDGER MONTH</div>
            <div style={{ textAlign: 'right' }}>SAFE CASH</div>
            <div style={{ textAlign: 'right' }}>BANK BALANCES</div>
            <div style={{ textAlign: 'right' }}>DEBT BALANCE</div>
            <div style={{ textAlign: 'right' }}>CLEARED</div>
            <div>NOTE</div>
            <div />
          </div>

          <div className="tm-snap-list-body">
            {visibleSnapshots.map((snap) => {
              const monthShort = MONTH_NAMES[snap.view_month - 1]?.slice(0, 3) || '';
              return (
                <button
                  key={snap.id}
                  type="button"
                  className="tm-snap-list-row"
                  onClick={() => {
                    setEditingNote(false);
                    onSelectSnapshot(snap.id);
                  }}
                  aria-label={`Open snapshot from ${formatSnapshotDateLabel(snap.snapshot_date)} at ${formatSnapshotTimeLabel(snap.captured_at)}`}
                >
                  <div className="tm-snap-list-cell-date">
                    <span className="tm-snap-item-date">
                      {formatSnapshotDateLabel(snap.snapshot_date)}
                    </span>
                    <span className="tm-snap-item-time">
                      {formatSnapshotTimeLabel(snap.captured_at)}
                    </span>
                  </div>

                  <div className="tm-snap-list-cell-month">
                    <span className="tm-snap-muted-pill">
                      {monthShort} {snap.view_year}
                    </span>
                  </div>

                  <div className="tm-snap-list-cell-num">
                    <span className="tm-mobile-label">SAFE CASH</span>
                    <span
                      style={{
                        fontWeight: 700,
                        color:
                          snap.current_safe_cash >= 0
                            ? 'var(--as-accent-primary)'
                            : 'var(--as-status-error)',
                      }}
                    >
                      {fmtFull(snap.current_safe_cash)}
                    </span>
                  </div>

                  <div className="tm-snap-list-cell-num">
                    <span className="tm-mobile-label">BANK BALANCES</span>
                    <span style={{ color: 'var(--as-text-primary)' }}>
                      {fmtFull(snap.total_balance)}
                    </span>
                  </div>

                  <div className="tm-snap-list-cell-num">
                    <span className="tm-mobile-label">DEBT BALANCE</span>
                    <span style={{ color: 'var(--as-text-secondary)' }}>
                      {fmtFull(snap.total_debt_balance)}
                    </span>
                  </div>

                  <div className="tm-snap-list-cell-num">
                    <span className="tm-mobile-label">CLEARED</span>
                    <span style={{ color: 'var(--as-text-secondary)' }}>
                      {snap.paid_count}/{snap.total_count}
                    </span>
                  </div>

                  <div className="tm-snap-list-cell-note" title={snap.note || undefined}>
                    {snap.note ? (
                      <span>{snap.note}</span>
                    ) : (
                      <span style={{ color: 'var(--as-text-tertiary)' }}>—</span>
                    )}
                  </div>

                  <div className="tm-snap-list-cell-open" aria-hidden="true">
                    <span>Open</span>
                    <ChevronRight size={14} strokeWidth={2.0} focusable="false" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
