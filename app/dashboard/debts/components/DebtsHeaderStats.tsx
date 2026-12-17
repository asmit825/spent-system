// Dense single-row header with inline KPI pills, CSV/modal actions, and recovery banners.

import { RefObject } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CreditCard,
  Download,
  FileUp,
  Plus,
  Target,
  Upload,
  Zap,
} from 'lucide-react';
import { fmt } from '../types';

interface DebtsHeaderStatsProps {
  loading: boolean;
  error: string | null;
  unauthorized: boolean;
  debtsCount: number;
  uploadingCsv: boolean;
  csvInputRef: RefObject<HTMLInputElement | null>;
  totalDebt: number;
  totalPayments: number;
  badDebt: number;
  totalDueNow: number;
  onRetry: () => void;
  onDownloadTemplate: () => void;
  onDownloadExport: () => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onOpenBonusModal: () => void;
  onOpenAddModal: () => void;
}

export default function DebtsHeaderStats({
  loading,
  error,
  unauthorized,
  debtsCount,
  uploadingCsv,
  csvInputRef,
  totalDebt,
  totalPayments,
  badDebt,
  totalDueNow,
  onRetry,
  onDownloadTemplate,
  onDownloadExport,
  onFileUpload,
  onOpenBonusModal,
  onOpenAddModal,
}: DebtsHeaderStatsProps) {
  return (
    <>
      <div className="debts-top-header">
        <div className="debts-title-cluster">
          <h2 className="debts-title">
            <CreditCard
              size={16}
              strokeWidth={2.0}
              aria-hidden="true"
              focusable="false"
              style={{ color: 'var(--as-accent-primary)', flexShrink: 0 }}
            />
            <span>Debts</span>
          </h2>
          <div className="debts-kpi-strip" aria-label="Debt summary metrics">
            <span className="debts-kpi-pill">
              <span className="debts-kpi-label">Total</span>
              <span className="debts-kpi-val">{loading ? '—' : fmt(totalDebt)}</span>
            </span>
            <span className="debts-kpi-pill">
              <span className="debts-kpi-label">Min</span>
              <span className="debts-kpi-val">{loading ? '—' : fmt(totalPayments)}</span>
            </span>
            <span className="debts-kpi-pill">
              <span className="debts-kpi-label">Bad</span>
              <span
                className="debts-kpi-val"
                style={{
                  color:
                    !loading && badDebt > 0.005
                      ? 'var(--as-status-error)'
                      : 'var(--as-text-tertiary)',
                }}
              >
                {loading ? '—' : fmt(badDebt)}
              </span>
            </span>
            {!loading && totalDueNow > 0 && (
              <span
                className="debts-kpi-pill"
                style={{
                  borderColor: 'color-mix(in srgb, var(--as-status-error) 35%, transparent)',
                }}
              >
                <Zap
                  size={12}
                  strokeWidth={2.0}
                  aria-hidden="true"
                  focusable="false"
                  style={{ color: 'var(--as-status-error)' }}
                />
                <span className="debts-kpi-label" style={{ color: 'var(--as-status-error)' }}>
                  Due Now
                </span>
                <span className="debts-kpi-val" style={{ color: 'var(--as-status-error)' }}>
                  {fmt(totalDueNow)}
                </span>
              </span>
            )}
          </div>
        </div>

        <div className="debts-actions-bar">
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={onDownloadTemplate}
            title="Download CSV template"
          >
            <Download size={13} strokeWidth={2.0} aria-hidden="true" focusable="false" />
            <span>Template</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={onDownloadExport}
            disabled={debtsCount === 0}
            title="Export debts to CSV"
          >
            <Upload size={13} strokeWidth={2.0} aria-hidden="true" focusable="false" />
            <span>Export</span>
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
            <FileUp size={13} strokeWidth={2.0} aria-hidden="true" focusable="false" />
            <span>{uploadingCsv ? 'Uploading...' : 'Upload'}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={onOpenBonusModal}
            disabled={debtsCount === 0}
          >
            <Target size={13} strokeWidth={2.0} aria-hidden="true" focusable="false" />
            <span>Plan Bonus</span>
          </button>
          <button type="button" className="btn btn-primary btn-small" onClick={onOpenAddModal}>
            <Plus size={13} strokeWidth={2.0} aria-hidden="true" focusable="false" />
            <span>Add Debt</span>
          </button>
        </div>
      </div>

      {unauthorized ? (
        <div className="debts-banner" role="alert">
          <div className="debts-banner-msg">
            <AlertTriangle size={15} strokeWidth={2.0} aria-hidden="true" focusable="false" />
            <span>Sign in or enter Sandbox Mode to view and manage your debts.</span>
          </div>
          <Link href="/" className="btn btn-primary btn-small">
            Sign In / Sandbox
          </Link>
        </div>
      ) : (
        error && (
          <div className="debts-banner" role="alert">
            <div className="debts-banner-msg">
              <AlertTriangle size={15} strokeWidth={2.0} aria-hidden="true" focusable="false" />
              <span>{error}</span>
            </div>
            <button type="button" className="btn btn-secondary btn-small" onClick={onRetry}>
              Retry
            </button>
          </div>
        )
      )}
    </>
  );
}
