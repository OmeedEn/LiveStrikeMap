"use client";

import { memo, useMemo } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { getTimelineData, type TimeRange } from "@/lib/analytics-queries";

interface StrikeTimelineProps {
  range: TimeRange;
}

interface TooltipPayloadEntry {
  value: number;
  payload: { label: string; count: number };
}

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="border border-tactical-green/30 bg-tactical-bg/95 px-3 py-2 shadow-lg backdrop-blur-sm">
      <p className="font-jetbrains text-xs text-tactical-muted">{label}</p>
      <p className="font-jetbrains text-sm font-bold text-tactical-green">
        {payload[0].value} events
      </p>
    </div>
  );
}

const StrikeTimeline = memo(function StrikeTimeline({
  range,
}: StrikeTimelineProps) {
  const data = useMemo(() => getTimelineData(range), [range]);

  if (data.length === 0) {
    return (
      <div className="flex h-[300px] items-center justify-center">
        <p className="font-jetbrains text-sm text-tactical-muted">
          No data for selected range
        </p>
      </div>
    );
  }

  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="strikeGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#22c55e" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="rgba(34, 197, 94, 0.08)"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            stroke="#64748b"
            tick={{ fill: "#64748b", fontSize: 10, fontFamily: "monospace" }}
            tickLine={false}
            axisLine={{ stroke: "rgba(34, 197, 94, 0.15)" }}
            interval="preserveStartEnd"
          />
          <YAxis
            stroke="#64748b"
            tick={{ fill: "#64748b", fontSize: 10, fontFamily: "monospace" }}
            tickLine={false}
            axisLine={{ stroke: "rgba(34, 197, 94, 0.15)" }}
            allowDecimals={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="count"
            stroke="#22c55e"
            strokeWidth={2}
            fill="url(#strikeGradient)"
            dot={false}
            activeDot={{
              r: 4,
              fill: "#22c55e",
              stroke: "#0a0e1a",
              strokeWidth: 2,
            }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
});

export default StrikeTimeline;
