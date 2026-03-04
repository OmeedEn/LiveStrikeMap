"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { TacticalPanel } from "@/components/ui";
import { SourceReliability } from "@/components/analytics";
import ExportButton from "@/components/analytics/ExportButton";
import { MOCK_EVENTS } from "@/lib/mock-data";
import { buildFilterSummary } from "@/utils/export";
import type { TimeRange } from "@/lib/analytics-queries";

// Dynamic imports for Recharts-based components (SSR-safe)
const StrikeTimeline = dynamic(
  () => import("@/components/analytics/StrikeTimeline"),
  { ssr: false, loading: () => <ChartSkeleton /> },
);
const RegionalBreakdown = dynamic(
  () => import("@/components/analytics/RegionalBreakdown"),
  { ssr: false, loading: () => <ChartSkeleton /> },
);
const EventTypeDistribution = dynamic(
  () => import("@/components/analytics/EventTypeDistribution"),
  { ssr: false, loading: () => <ChartSkeleton /> },
);
const WeaponBreakdown = dynamic(
  () => import("@/components/analytics/WeaponBreakdown"),
  { ssr: false, loading: () => <ChartSkeleton /> },
);

function ChartSkeleton() {
  return (
    <div className="flex h-[300px] items-center justify-center">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-tactical-green/30 border-t-tactical-green" />
    </div>
  );
}

const TIME_RANGES: { value: TimeRange; label: string }[] = [
  { value: "24h", label: "24H" },
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
  { value: "all", label: "ALL" },
];

/** Map TimeRange to max-age in hours for event filtering. */
const RANGE_TO_HOURS: Record<TimeRange, number | null> = {
  "24h": 24,
  "7d": 7 * 24,
  "30d": 30 * 24,
  all: null,
};

export default function AnalyticsPage() {
  const [range, setRange] = useState<TimeRange>("7d");

  // Compute filtered events for export based on current time range
  const filteredEvents = useMemo(() => {
    const maxAgeHours = RANGE_TO_HOURS[range];
    if (maxAgeHours === null) return MOCK_EVENTS;

    const cutoff = Date.now() - maxAgeHours * 60 * 60 * 1000;
    return MOCK_EVENTS.filter(
      (e) => new Date(e.event_timestamp).getTime() >= cutoff,
    );
  }, [range]);

  const filterSummary = useMemo(
    () => buildFilterSummary({ types: [], countries: [] }) + `-${range}`,
    [range],
  );

  return (
    <main className="min-h-screen bg-tactical-bg px-4 pb-8 pt-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-orbitron text-lg font-bold uppercase tracking-widest text-tactical-green">
            Analytics Dashboard
          </h1>
          <p className="mt-1 font-jetbrains text-xs text-tactical-muted">
            Conflict event analysis and source intelligence
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Export button */}
          <ExportButton events={filteredEvents} filterSummary={filterSummary} />

          {/* Date range filter */}
          <div className="flex items-center gap-1 rounded border border-tactical-green/20 bg-tactical-bg-light/50 p-1">
            {TIME_RANGES.map(({ value, label }) => (
              <button
                key={value}
                onClick={() => setRange(value)}
                className={`rounded px-3 py-1.5 font-jetbrains text-xs font-medium transition-all ${
                  range === value
                    ? "bg-tactical-green/20 text-tactical-green shadow-[0_0_8px_rgba(34,197,94,0.15)]"
                    : "text-tactical-muted hover:bg-tactical-green/5 hover:text-tactical-text"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Charts grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Strike Timeline -- full width */}
        <div className="lg:col-span-2">
          <TacticalPanel title="Strike Timeline">
            <StrikeTimeline range={range} />
          </TacticalPanel>
        </div>

        {/* Event Type Distribution */}
        <TacticalPanel title="Event Type Distribution">
          <EventTypeDistribution range={range} />
        </TacticalPanel>

        {/* Regional Breakdown */}
        <TacticalPanel title="Regional Breakdown">
          <RegionalBreakdown range={range} />
        </TacticalPanel>

        {/* Weapon Breakdown */}
        <TacticalPanel title="Weapon Breakdown">
          <WeaponBreakdown range={range} />
        </TacticalPanel>

        {/* Source Reliability */}
        <TacticalPanel title="Source Reliability">
          <SourceReliability range={range} />
        </TacticalPanel>
      </div>

      {/* Back to map link */}
      <div className="mt-6 flex justify-center">
        <a
          href="/"
          className="font-jetbrains text-xs text-tactical-muted transition-colors hover:text-tactical-green"
        >
          &larr; Back to Tactical Map
        </a>
      </div>
    </main>
  );
}
