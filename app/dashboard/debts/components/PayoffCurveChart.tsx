// Dual-series Recharts balance and cumulative interest trajectory chart for the Payoff Workbench.

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import type { PayoffDebtSummary, PayoffScheduleMonth } from '@/app/lib/payoff-engine';
import { fmt, fmtCompact, VisibleRows } from '../types';

interface PayoffCurveChartProps {
  debtsOrder: PayoffDebtSummary[];
  schedule: PayoffScheduleMonth[];
  visibleRows: VisibleRows;
}

export default function PayoffCurveChart({
  debtsOrder,
  schedule,
  visibleRows,
}: PayoffCurveChartProps) {
  const chartHeight = visibleRows === 'all' ? 448 : visibleRows === 10 ? 336 : 224;
  const totalStarting = debtsOrder.reduce((sum, d) => sum + d.starting_balance, 0);
  const curveData = schedule.map((row) => ({
    label: row.label,
    remaining_total: row.remaining_total,
    cumulative_interest: row.cumulative_interest,
  }));

  if (curveData.length === 0 || totalStarting <= 0.01) {
    return (
      <div className="debts-chart-wrap" style={{ height: chartHeight + 24 }}>
        <div className="debts-chart-empty">No active balances to plot.</div>
      </div>
    );
  }

  return (
    <div className="debts-chart-wrap" style={{ height: chartHeight + 24 }}>
      <ResponsiveContainer
        width="100%"
        height={chartHeight}
        minWidth={0}
        minHeight={chartHeight}
        initialDimension={{ width: 640, height: chartHeight }}
      >
        <AreaChart data={curveData}>
          <defs>
            <linearGradient id="debtsPrincipalGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--as-accent-primary)" stopOpacity={0.3} />
              <stop offset="95%" stopColor="var(--as-accent-primary)" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="debtsInterestGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--as-status-error)" stopOpacity={0.28} />
              <stop offset="95%" stopColor="var(--as-status-error)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--as-border-subtle)" />
          <XAxis
            dataKey="label"
            tick={{
              fill: 'var(--as-text-tertiary)',
              fontSize: 11,
              fontFamily: 'var(--as-font-mono)',
            }}
            stroke="var(--as-border-subtle)"
            minTickGap={24}
          />
          <YAxis
            tickFormatter={(v) => fmtCompact(Number(v))}
            tick={{
              fill: 'var(--as-text-tertiary)',
              fontSize: 11,
              fontFamily: 'var(--as-font-mono)',
            }}
            stroke="var(--as-border-subtle)"
            width={56}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--as-bg-overlay)',
              border: '1px solid var(--as-border-strong)',
              borderRadius: 'var(--as-radius-sm)',
              color: 'var(--as-text-primary)',
              fontSize: '0.75rem',
              fontFamily: 'var(--as-font-mono)',
            }}
            itemStyle={{ color: 'var(--as-text-primary)' }}
            labelStyle={{ color: 'var(--as-text-primary)', fontWeight: 600 }}
            formatter={(val, name) => [
              fmt(Number(val)),
              name === 'remaining_total' ? 'Remaining Principal' : 'Cumulative Interest',
            ]}
          />
          <Area
            type="monotone"
            dataKey="remaining_total"
            stroke="var(--as-accent-primary)"
            strokeWidth={2}
            fill="url(#debtsPrincipalGrad)"
            name="remaining_total"
          />
          <Area
            type="monotone"
            dataKey="cumulative_interest"
            stroke="var(--as-status-error)"
            strokeWidth={1.75}
            fill="url(#debtsInterestGrad)"
            name="cumulative_interest"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
