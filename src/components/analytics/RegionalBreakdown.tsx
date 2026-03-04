"use client";

import { memo, useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { getRegionalData, type TimeRange } from "@/lib/analytics-queries";

interface RegionalBreakdownProps {
  range: TimeRange;
}

const COUNTRY_COLORS: Record<string, string> = {
  Iran: "#ef4444",
  Israel: "#3b82f6",
  Yemen: "#f59e0b",
};

interface TooltipPayloadEntry {
  value: number;
  payload: { location: string; country: string; count: number };
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
}) {
  if (!active || !payload?.length) return null;

  const data = payload[0].payload;
  const color = COUNTRY_COLORS[data.country] || "#64748b";

  return (
    <div className="border border-tactical-green/30 bg-tactical-bg/95 px-3 py-2 shadow-lg backdrop-blur-sm">
      <p className="font-jetbrains text-xs text-tactical-muted">
        {data.location}
      </p>
      <p className="font-jetbrains text-xs text-tactical-muted">
        {data.country}
      </p>
      <p className="font-jetbrains text-sm font-bold" style={{ color }}>
        {data.count} events
      </p>
    </div>
  );
}

const RegionalBreakdown = memo(function RegionalBreakdown({
  range,
}: RegionalBreakdownProps) {
  const data = useMemo(() => getRegionalData(range), [range]);

  // Take top 12 locations to avoid chart overcrowding
  const chartData = useMemo(() => data.slice(0, 12), [data]);

  if (chartData.length === 0) {
    return (
      <div className="flex h-[300px] items-center justify-center">
        <p className="font-jetbrains text-sm text-tactical-muted">
          No regional data
        </p>
      </div>
    );
  }

  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          layout="vertical"
          margin={{ top: 10, right: 20, left: 0, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="rgba(34, 197, 94, 0.08)"
            horizontal={false}
          />
          <XAxis
            type="number"
            stroke="#64748b"
            tick={{ fill: "#64748b", fontSize: 10, fontFamily: "monospace" }}
            tickLine={false}
            axisLine={{ stroke: "rgba(34, 197, 94, 0.15)" }}
            allowDecimals={false}
          />
          <YAxis
            type="category"
            dataKey="location"
            stroke="#64748b"
            tick={{ fill: "#64748b", fontSize: 10, fontFamily: "monospace" }}
            tickLine={false}
            axisLine={{ stroke: "rgba(34, 197, 94, 0.15)" }}
            width={90}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="count" radius={[0, 4, 4, 0]} maxBarSize={20}>
            {chartData.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={COUNTRY_COLORS[entry.country] || "#64748b"}
                fillOpacity={0.8}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>

      {/* Country legend */}
      <div className="mt-2 flex items-center justify-center gap-4">
        {Object.entries(COUNTRY_COLORS).map(([country, color]) => (
          <div key={country} className="flex items-center gap-1.5">
            <div
              className="h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: color }}
            />
            <span className="font-jetbrains text-[10px] text-tactical-muted">
              {country}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
});

export default RegionalBreakdown;
