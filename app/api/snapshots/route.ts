// GET (list) and POST (capture manual daily snapshot) endpoints for /api/snapshots.

import { getAuthUserId } from '@/app/lib/auth';
import { sql } from '@/app/lib/db';
import { ensureDailySnapshotsTable } from '@/app/lib/snapshots-db';
import {
  mapSnapshotListRow,
  validateAndNormalizeSnapshotInput,
} from '@/app/lib/snapshots';

export async function GET(request: Request) {
  const userId = await getAuthUserId();
  if (!userId) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await ensureDailySnapshotsTable();
    const url = new URL(request.url);
    const monthParam = url.searchParams.get('month');
    const yearParam = url.searchParams.get('year');

    const month = monthParam ? parseInt(monthParam, 10) : null;
    const year = yearParam ? parseInt(yearParam, 10) : null;

    const result =
      month && year && month >= 1 && month <= 12 && year >= 2000 && year <= 2100
        ? await sql`
            SELECT
              id, snapshot_date, captured_at, view_month, view_year, note,
              current_safe_cash, month_end_projected, total_balance,
              total_income, income_received, total_expenses, expenses_paid,
              total_debt_payments, debts_paid, total_debt_balance,
              paid_count, total_count
            FROM daily_snapshots
            WHERE user_id = ${userId} AND view_month = ${month} AND view_year = ${year}
            ORDER BY snapshot_date DESC, captured_at DESC
          `
        : await sql`
            SELECT
              id, snapshot_date, captured_at, view_month, view_year, note,
              current_safe_cash, month_end_projected, total_balance,
              total_income, income_received, total_expenses, expenses_paid,
              total_debt_payments, debts_paid, total_debt_balance,
              paid_count, total_count
            FROM daily_snapshots
            WHERE user_id = ${userId}
            ORDER BY snapshot_date DESC, captured_at DESC
          `;

    return Response.json(result.rows.map(mapSnapshotListRow));
  } catch (error) {
    console.error('GET /api/snapshots error:', error);
    return Response.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const userId = await getAuthUserId();
  if (!userId) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await ensureDailySnapshotsTable();
    const body = await request.json();
    const validated = validateAndNormalizeSnapshotInput(body);
    if (!validated.ok) {
      return Response.json({ error: validated.error }, { status: 400 });
    }

    const { snapshot_date, view_month, view_year, note, payload, payload_json } = validated.data;
    const s = payload.summary;
    const id = crypto.randomUUID();
    const capturedAt = new Date().toISOString();

    await sql`
      INSERT INTO daily_snapshots (
        id, user_id, snapshot_date, captured_at, view_month, view_year, note,
        current_safe_cash, month_end_projected, total_balance,
        total_income, income_received, total_expenses, expenses_paid,
        total_debt_payments, debts_paid, total_debt_balance,
        paid_count, total_count, payload_json
      )
      VALUES (
        ${id}, ${userId}, ${snapshot_date}, ${capturedAt}, ${view_month}, ${view_year}, ${note},
        ${s.currentLiquidSafe}, ${s.monthEndProjected}, ${s.startingBalance},
        ${s.totalIncome}, ${s.incomeReceived}, ${s.totalExpenses}, ${s.expensesPaid},
        ${s.totalDebtPayments}, ${s.debtsPaid}, ${s.totalDebtBalance},
        ${s.paidObligationCount}, ${s.totalObligationCount}, ${payload_json}
      )
    `;

    return Response.json(
      {
        id,
        snapshot_date,
        captured_at: capturedAt,
        view_month,
        view_year,
        note,
        current_safe_cash: s.currentLiquidSafe,
        month_end_projected: s.monthEndProjected,
        total_balance: s.startingBalance,
        total_income: s.totalIncome,
        income_received: s.incomeReceived,
        total_expenses: s.totalExpenses,
        expenses_paid: s.expensesPaid,
        total_debt_payments: s.totalDebtPayments,
        debts_paid: s.debtsPaid,
        total_debt_balance: s.totalDebtBalance,
        paid_count: s.paidObligationCount,
        total_count: s.totalObligationCount,
        payload,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/snapshots error:', error);
    return Response.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
