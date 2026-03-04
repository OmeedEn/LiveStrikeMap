"use client";

/**
 * ConnectivityStatus -- status card for a single country's internet connectivity.
 *
 * Displays:
 * - Country flag emoji + name
 * - Status indicator (colored dot with pulse animation for non-normal states)
 * - Traffic percentage vs baseline
 * - Last updated timestamp
 *
 * Color mapping:
 *   Normal   = green
 *   Degraded = yellow
 *   Disrupted = orange
 *   Offline  = red
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ConnectivityLevel = "normal" | "degraded" | "disrupted" | "offline";

export interface ConnectivityStatusProps {
  country: string;
  countryCode: string;
  status: ConnectivityLevel;
  trafficPercentage: number;
  lastUpdated: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Country code to flag emoji */
const FLAG_MAP: Record<string, string> = {
  IR: "\u{1F1EE}\u{1F1F7}", // Iran
  IL: "\u{1F1EE}\u{1F1F1}", // Israel
  YE: "\u{1F1FE}\u{1F1EA}", // Yemen
};

/** Status-specific styling */
const STATUS_STYLES: Record<
  ConnectivityLevel,
  { dot: string; text: string; label: string; bg: string }
> = {
  normal: {
    dot: "bg-green-500",
    text: "text-green-400",
    label: "NORMAL",
    bg: "bg-green-500/10",
  },
  degraded: {
    dot: "bg-yellow-500",
    text: "text-yellow-400",
    label: "DEGRADED",
    bg: "bg-yellow-500/10",
  },
  disrupted: {
    dot: "bg-orange-500",
    text: "text-orange-400",
    label: "DISRUPTED",
    bg: "bg-orange-500/10",
  },
  offline: {
    dot: "bg-red-500",
    text: "text-red-400",
    label: "OFFLINE",
    bg: "bg-red-500/10",
  },
};

/** Format ISO timestamp to relative time */
function timeAgo(iso: string): string {
  try {
    const diff = Date.now() - new Date(iso).getTime();
    const seconds = Math.floor(diff / 1000);
    if (seconds < 60) return "just now";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  } catch {
    return "--";
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function ConnectivityStatus({
  country,
  countryCode,
  status,
  trafficPercentage,
  lastUpdated,
}: ConnectivityStatusProps) {
  const styles = STATUS_STYLES[status];
  const flag = FLAG_MAP[countryCode] ?? "";
  const isAbnormal = status !== "normal";

  return (
    <div className="flex items-center justify-between rounded border border-tactical-green/10 px-3 py-2">
      {/* Left: flag + country name + status dot */}
      <div className="flex items-center gap-2">
        {/* Status dot with optional pulse */}
        <span className="relative flex h-2 w-2">
          {isAbnormal && (
            <span
              className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${styles.dot}`}
            />
          )}
          <span
            className={`relative inline-flex h-2 w-2 rounded-full ${styles.dot}`}
          />
        </span>

        {/* Flag + country */}
        <span className="font-jetbrains text-xs text-tactical-text">
          {flag} {country}
        </span>
      </div>

      {/* Right: traffic % + status label + last updated */}
      <div className="flex items-center gap-3">
        {/* Traffic percentage */}
        <span className={`font-jetbrains text-xs font-medium ${styles.text}`}>
          {trafficPercentage}%
        </span>

        {/* Status badge */}
        <span
          className={`rounded px-1.5 py-0.5 font-jetbrains text-[9px] font-semibold uppercase tracking-wider ${styles.bg} ${styles.text}`}
        >
          {styles.label}
        </span>

        {/* Last updated */}
        <span className="font-jetbrains text-[9px] text-tactical-muted">
          {timeAgo(lastUpdated)}
        </span>
      </div>
    </div>
  );
}
