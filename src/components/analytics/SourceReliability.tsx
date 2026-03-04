"use client";

import { memo, useMemo } from "react";
import { getSourceData, type TimeRange } from "@/lib/analytics-queries";

interface SourceReliabilityProps {
  range: TimeRange;
}

function ConfidenceBar({ value }: { value: number }) {
  const percentage = Math.round(value * 100);

  let barColor = "bg-tactical-green";
  if (value < 0.5) barColor = "bg-tactical-red";
  else if (value < 0.7) barColor = "bg-tactical-amber";

  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-tactical-border">
        <div
          className={`h-full rounded-full ${barColor}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <span className="font-jetbrains text-xs text-tactical-muted">
        {percentage}%
      </span>
    </div>
  );
}

const SourceReliability = memo(function SourceReliability({
  range,
}: SourceReliabilityProps) {
  const data = useMemo(() => getSourceData(range), [range]);

  if (data.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center">
        <p className="font-jetbrains text-sm text-tactical-muted">
          No source data
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-tactical-green/20">
            <th className="pb-2 pr-4 text-left font-orbitron text-[10px] uppercase tracking-widest text-tactical-muted">
              Source
            </th>
            <th className="pb-2 pr-4 text-right font-orbitron text-[10px] uppercase tracking-widest text-tactical-muted">
              Events
            </th>
            <th className="pb-2 text-left font-orbitron text-[10px] uppercase tracking-widest text-tactical-muted">
              Avg Confidence
            </th>
          </tr>
        </thead>
        <tbody>
          {data.map((source) => (
            <tr
              key={source.source}
              className="border-b border-tactical-border/30 transition-colors hover:bg-tactical-green/5"
            >
              <td className="py-2.5 pr-4">
                <span className="font-jetbrains text-sm text-tactical-text">
                  {source.source}
                </span>
              </td>
              <td className="py-2.5 pr-4 text-right">
                <span className="font-jetbrains text-sm font-bold text-tactical-green">
                  {source.count}
                </span>
              </td>
              <td className="py-2.5">
                <ConfidenceBar value={source.avgConfidence} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});

export default SourceReliability;
