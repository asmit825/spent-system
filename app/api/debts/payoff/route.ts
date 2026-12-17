// Authenticated GET handler computing unified cascading rollover debt payoff plans.
import { getAuthUserId } from '@/app/lib/auth';
import { sql } from '@/app/lib/db';
import { PayoffDebtInput, PayoffStrategy, simulatePayoffPlan } from '@/app/lib/payoff-engine';

export async function GET(request: Request) {
  const userId = await getAuthUserId();
  if (!userId) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);
  const rawStrategy = url.searchParams.get('strategy');
  const strategy: PayoffStrategy = rawStrategy === 'avalanche' ? 'avalanche' : 'snowball';
  const parsedExtra = parseFloat(url.searchParams.get('extra_payment') || '0');
  const extraPayment = Number.isFinite(parsedExtra) && parsedExtra > 0 ? parsedExtra : 0;
  const excludeIdsStr = url.searchParams.get('exclude_ids') || '';
  const excludeIds = excludeIdsStr
    ? excludeIdsStr
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const targetMonthsStr = url.searchParams.get('target_months');
  const parsedTarget = targetMonthsStr ? parseInt(targetMonthsStr, 10) : NaN;
  const targetMonths = Number.isFinite(parsedTarget) && parsedTarget > 0 ? parsedTarget : null;

  try {
    const debtsResult = await sql`
      SELECT id, name, balance, interest_rate, minimum_payment
      FROM debts
      WHERE user_id = ${userId} AND balance > 0
    `;

    const debts: PayoffDebtInput[] = debtsResult.rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      balance: parseFloat(String(row.balance)) || 0,
      interest_rate: parseFloat(String(row.interest_rate)) || 0,
      minimum_payment: parseFloat(String(row.minimum_payment)) || 0,
    }));

    const result = simulatePayoffPlan(debts, {
      strategy,
      extraPayment,
      targetMonths,
      excludeIds,
    });

    return Response.json(result);
  } catch (err) {
    console.error(err);
    return Response.json({ error: 'Failed to calculate payoff plan' }, { status: 500 });
  }
}
