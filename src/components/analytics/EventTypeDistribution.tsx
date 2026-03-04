"use client";

import { memo, useMemo } from "react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { getEventTypeData, type TimeRange } from "@/lib/analytics-queries";

interface EventTypeDistributionProps {
  range: TimeRange;
}

interface TooltipPayloadEntry {
  value: number;
  payload: { label: string; count: number; color: string };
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

  return (
    <div className="border border-tactical-green/30 bg-tactical-bg/95 px-3 py-2 shadow-lg backdrop-blur-sm">
      <p className="font-jetbrains text-xs text-tactical-muted">{data.label}</p>
      <p
        className="font-jetbrains text-sm font-bold"
        style={{ color: data.color }}
      >
        {data.count} events
      </p>
    </div>
  );
}

interface LegendEntry {
  value: string;
  color: string;
}

function CustomLegend({ payload }: { payload?: LegendEntry[] }) {
  if (!payload) return null;

  return (
    <div className="flex flex-wrap justify-center gap-x-3 gap-y-1">
      {payload.map((entry) => (
        <div key={entry.value} className="flex items-center gap-1.5">
          <div
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: entry.color }}
          />
          <span className="font-jetbrains text-[10px] text-tactical-muted">
            {entry.value}
          </span>
        </div>
      ))}
    </div>
  );
}

const EventTypeDistribution = memo(function EventTypeDistribution({
  range,
}: EventTypeDistributionProps) {
  const data = useMemo(() => getEventTypeData(range), [range]);

  const total = useMemo(
    () => data.reduce((sum, d) => sum + d.count, 0),
    [data]
  );

  if (data.length === 0) {
    return (
      <div className="flex h-[300px] items-center justify-center">
        <p className="font-jetbrains text-sm text-tactical-muted">
          No event data
        </p>
      </div>
    );
  }

  return (
    <div className="h-[340px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="45%"
            innerRadius={60}
            outerRadius={100}
            paddingAngle={2}
            dataKey="count"
            nameKey="label"
            strokeWidth={0}
          >
            {data.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={entry.color}
                fillOpacity={0.85}
              />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
          <Legend
            content={<CustomLegend />}
            verticalAlign="bottom"
            height={40}
          />

          {/* Center text overlay -- total count */}
          <text
            x="50%"
            y="42%"
            textAnchor="middle"
            dominantBaseline="central"
            fill="#22c55e"
            fontFamily="monospace"
            fontSize={28}
            fontWeight="bold"
          >
            {total}
          </text>
          <text
            x="50%"
            y="50%"
            textAnchor="middle"
            dominantBaseline="central"
            fill="#64748b"
            fontFamily="monospace"
            fontSize={10}
          >
            TOTAL
          </text>
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
});

export default EventTypeDistribution;
