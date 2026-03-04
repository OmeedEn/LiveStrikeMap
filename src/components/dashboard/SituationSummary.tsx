"use client";

import { useEffect, useState, useCallback } from "react";
import TacticalPanel from "@/components/ui/TacticalPanel";
import ThreatBadge from "@/components/ui/ThreatBadge";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface SummaryData {
  id: string;
  summary_text: string;
  threat_level: "low" | "medium" | "high" | "critical";
  key_developments: string[];
  escalation_indicators: string[];
  event_count: number;
  time_range_start: string;
  time_range_end: string;
  created_at: string;
}

type ThreatBadgeLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Map DB lowercase threat level to ThreatBadge uppercase format. */
function threatToUpper(level: string): ThreatBadgeLevel {
  const map: Record<string, ThreatBadgeLevel> = {
    low: "LOW",
    medium: "MEDIUM",
    high: "HIGH",
    critical: "CRITICAL",
  };
  return map[level] ?? "LOW";
}

/** Format an ISO timestamp to a short readable string. */
function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "--:--";
  }
}

/** How long ago a timestamp was, in human-readable form. */
function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

// ---------------------------------------------------------------------------
// Auto-refresh interval (1 hour)
// ---------------------------------------------------------------------------

const REFRESH_INTERVAL_MS = 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Loading skeleton
// ---------------------------------------------------------------------------

function SummarySkeleton() {
  return (
    <div className="animate-tactical-pulse space-y-4">
      {/* Threat badge placeholder */}
      <div className="flex items-center gap-3">
        <div className="h-5 w-20 rounded-full bg-tactical-green/10" />
        <div className="h-3 w-32 rounded bg-tactical-green/10" />
      </div>

      {/* Summary text placeholders */}
      <div className="space-y-2">
        <div className="h-3 w-full rounded bg-tactical-green/5" />
        <div className="h-3 w-11/12 rounded bg-tactical-green/5" />
        <div className="h-3 w-4/5 rounded bg-tactical-green/5" />
        <div className="h-3 w-full rounded bg-tactical-green/5" />
        <div className="h-3 w-3/4 rounded bg-tactical-green/5" />
      </div>

      {/* Key developments placeholders */}
      <div className="space-y-2">
        <div className="h-3 w-36 rounded bg-tactical-green/10" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-start gap-2">
            <div className="mt-1 h-1.5 w-1.5 rounded-full bg-tactical-green/10" />
            <div className="h-3 flex-1 rounded bg-tactical-green/5" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function SituationSummary() {
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/summaries");
      if (!res.ok) {
        setError(true);
        return;
      }
      const json = await res.json();
      if (json.data) {
        setSummary(json.data as SummaryData);
        setError(false);
      }
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial fetch + hourly refresh
  useEffect(() => {
    fetchSummary();
    const interval = setInterval(fetchSummary, REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchSummary]);

  return (
    <TacticalPanel title="AI SITUATION ANALYSIS" variant="glow">
      {/* Loading state */}
      {loading && <SummarySkeleton />}

      {/* Error / no data state */}
      {!loading && (error || !summary) && (
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <div className="h-1 w-1 rounded-full bg-tactical-muted" />
          <span className="font-jetbrains text-xs uppercase tracking-widest text-tactical-muted">
            No recent analysis available
          </span>
        </div>
      )}

      {/* Summary content */}
      {!loading && summary && (
        <div className="space-y-4">
          {/* Header: threat badge + metadata */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <ThreatBadge
                level={threatToUpper(summary.threat_level)}
                size="lg"
              />
              <span className="font-jetbrains text-[10px] uppercase tracking-wider text-tactical-muted">
                {summary.event_count} events analyzed
              </span>
            </div>
            <span className="font-jetbrains text-[10px] tracking-wider text-tactical-muted">
              {timeAgo(summary.created_at)}
            </span>
          </div>

          {/* Time range */}
          <div className="font-jetbrains text-[10px] tracking-wider text-tactical-muted">
            {formatTime(summary.time_range_start)} &mdash;{" "}
            {formatTime(summary.time_range_end)} UTC
          </div>

          {/* Summary text */}
          <div className="space-y-2">
            {summary.summary_text.split("\n").map((paragraph, i) => {
              const trimmed = paragraph.trim();
              if (!trimmed) return null;
              return (
                <p
                  key={i}
                  className="font-rajdhani text-sm leading-relaxed text-tactical-text"
                >
                  {trimmed}
                </p>
              );
            })}
          </div>

          {/* Key developments */}
          {summary.key_developments.length > 0 && (
            <div>
              <h4 className="mb-2 font-orbitron text-[10px] font-semibold uppercase tracking-widest text-tactical-green">
                Key Developments
              </h4>
              <ul className="space-y-1.5">
                {summary.key_developments.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-tactical-green/50" />
                    <span className="font-rajdhani text-xs leading-snug text-tactical-text/80">
                      {String(item)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Escalation indicators */}
          {summary.escalation_indicators.length > 0 && (
            <div>
              <h4 className="mb-2 font-orbitron text-[10px] font-semibold uppercase tracking-widest text-tactical-amber">
                Escalation Indicators
              </h4>
              <ul className="space-y-1.5">
                {summary.escalation_indicators.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-tactical-amber/50" />
                    <span className="font-rajdhani text-xs leading-snug text-tactical-amber/80">
                      {String(item)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </TacticalPanel>
  );
}
