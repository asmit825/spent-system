// Idempotent SQLite and Postgres bootstrap for the daily_snapshots table and index.

import { sql } from '@/app/lib/db';

let ensurePromise: Promise<void> | null = null;

export function ensureDailySnapshotsTable(): Promise<void> {
  if (!ensurePromise) {
    ensurePromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS daily_snapshots (
          id VARCHAR(100) PRIMARY KEY,
          user_id VARCHAR(100) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          snapshot_date VARCHAR(20) NOT NULL,
          captured_at VARCHAR(64) NOT NULL,
          view_month INTEGER NOT NULL,
          view_year INTEGER NOT NULL,
          note TEXT,
          current_safe_cash DECIMAL(12, 2) NOT NULL DEFAULT 0.0,
          month_end_projected DECIMAL(12, 2) NOT NULL DEFAULT 0.0,
          total_balance DECIMAL(12, 2) NOT NULL DEFAULT 0.0,
          total_income DECIMAL(12, 2) NOT NULL DEFAULT 0.0,
          income_received DECIMAL(12, 2) NOT NULL DEFAULT 0.0,
          total_expenses DECIMAL(12, 2) NOT NULL DEFAULT 0.0,
          expenses_paid DECIMAL(12, 2) NOT NULL DEFAULT 0.0,
          total_debt_payments DECIMAL(12, 2) NOT NULL DEFAULT 0.0,
          debts_paid DECIMAL(12, 2) NOT NULL DEFAULT 0.0,
          total_debt_balance DECIMAL(12, 2) NOT NULL DEFAULT 0.0,
          paid_count INTEGER NOT NULL DEFAULT 0,
          total_count INTEGER NOT NULL DEFAULT 0,
          payload_json TEXT NOT NULL
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS idx_daily_snapshots_user_date
        ON daily_snapshots (user_id, snapshot_date DESC, captured_at DESC)
      `;
    })().catch((err) => {
      ensurePromise = null;
      throw err;
    });
  }
  return ensurePromise;
}
