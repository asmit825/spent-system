// GET (detail), PATCH (note update), and DELETE endpoints for /api/snapshots/[id].

import { getAuthUserId } from '@/app/lib/auth';
import { sql } from '@/app/lib/db';
import { ensureDailySnapshotsTable } from '@/app/lib/snapshots-db';
import { mapSnapshotDetailRow, mapSnapshotListRow } from '@/app/lib/snapshots';

export async function GET(_request: Request, props: { params: Promise<{ id: string }> }) {
  const userId = await getAuthUserId();
  if (!userId) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await props.params;
  try {
    await ensureDailySnapshotsTable();
    const result = await sql`
      SELECT
        id, snapshot_date, captured_at, view_month, view_year, note,
        current_safe_cash, month_end_projected, total_balance,
        total_income, income_received, total_expenses, expenses_paid,
        total_debt_payments, debts_paid, total_debt_balance,
        paid_count, total_count, payload_json
      FROM daily_snapshots
      WHERE id = ${id} AND user_id = ${userId}
    `;

    if (result.rows.length === 0) {
      return Response.json({ error: 'Snapshot not found' }, { status: 404 });
    }

    return Response.json(mapSnapshotDetailRow(result.rows[0]));
  } catch (error) {
    console.error('GET /api/snapshots/[id] error:', error);
    return Response.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function PATCH(request: Request, props: { params: Promise<{ id: string }> }) {
  const userId = await getAuthUserId();
  if (!userId) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await props.params;
  try {
    await ensureDailySnapshotsTable();
    const existing = await sql`
      SELECT id FROM daily_snapshots WHERE id = ${id} AND user_id = ${userId}
    `;
    if (existing.rows.length === 0) {
      return Response.json({ error: 'Snapshot not found' }, { status: 404 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const rawNote = typeof body?.note === 'string' ? body.note.trim().slice(0, 240) : '';
    const note = rawNote.length > 0 ? rawNote : null;

    await sql`
      UPDATE daily_snapshots
      SET note = ${note}
      WHERE id = ${id} AND user_id = ${userId}
    `;

    const updated = await sql`
      SELECT
        id, snapshot_date, captured_at, view_month, view_year, note,
        current_safe_cash, month_end_projected, total_balance,
        total_income, income_received, total_expenses, expenses_paid,
        total_debt_payments, debts_paid, total_debt_balance,
        paid_count, total_count
      FROM daily_snapshots
      WHERE id = ${id} AND user_id = ${userId}
    `;

    return Response.json(mapSnapshotListRow(updated.rows[0]));
  } catch (error) {
    console.error('PATCH /api/snapshots/[id] error:', error);
    return Response.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, props: { params: Promise<{ id: string }> }) {
  const userId = await getAuthUserId();
  if (!userId) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await props.params;
  try {
    await ensureDailySnapshotsTable();
    const existing = await sql`
      SELECT id FROM daily_snapshots WHERE id = ${id} AND user_id = ${userId}
    `;
    if (existing.rows.length === 0) {
      return Response.json({ error: 'Snapshot not found' }, { status: 404 });
    }

    await sql`
      DELETE FROM daily_snapshots WHERE id = ${id} AND user_id = ${userId}
    `;

    return new Response(null, { status: 204 });
  } catch (error) {
    console.error('DELETE /api/snapshots/[id] error:', error);
    return Response.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
