"use client";

import { StatsBar } from "@/components/stats";
import { useEventStats } from "@/hooks/useEventStats";
import type { ThreatLevel } from "@/hooks/useEventStats";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface TopBarProps {
  /** Override connection status (from EventContext). */
  isConnected?: boolean;
}

// ---------------------------------------------------------------------------
// Threat badge styling
// ---------------------------------------------------------------------------

const threatColors: Record<
  ThreatLevel,
  { bg: string; text: string; label: string; pulse: boolean }
> = {
  LOW: {
    bg: "bg-tactical-green/20",
    text: "text-tactical-green",
    label: "LOW",
    pulse: false,
  },
  MEDIUM: {
    bg: "bg-tactical-amber/20",
    text: "text-tactical-amber",
    label: "MED",
    pulse: false,
  },
  HIGH: {
    bg: "bg-orange-500/20",
    text: "text-orange-500",
    label: "HIGH",
    pulse: true,
  },
  CRITICAL: {
    bg: "bg-tactical-red/20",
    text: "text-tactical-red",
    label: "CRIT",
    pulse: true,
  },
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function TopBar({ isConnected = false }: TopBarProps) {
  const { stats, threatLevel, eventsPerHour } = useEventStats();
  const threat = threatColors[threatLevel];

  return (
    <header className="fixed left-0 right-0 top-0 z-50 flex h-12 items-center border-b border-tactical-green/20 bg-tactical-bg/95 px-4 backdrop-blur-sm">
      {/* Left: Logo */}
      <div className="flex items-center gap-2">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-tactical-green opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-tactical-green" />
        </span>
        <span className="tactical-text-glow font-orbitron text-sm font-bold tracking-wider text-tactical-green sm:text-base">
          LIVESTRIKEMAP
        </span>
      </div>

      {/* Center: Animated Stats Bar (hidden on mobile) */}
      <StatsBar stats={stats} />

      {/* Right: Threat level + connection */}
      <div className="ml-auto flex items-center gap-3">
        {/* Threat level badge */}
        <div
          className={`flex items-center gap-1.5 rounded px-2 py-0.5 ${threat.bg} ${
            threat.pulse ? "animate-threat-pulse" : ""
          }`}
        >
          <span
            className={`font-orbitron text-[10px] font-bold tracking-wider ${threat.text}`}
          >
            {threat.label}
          </span>
          {eventsPerHour > 0 && (
            <span
              className={`font-jetbrains text-[9px] tracking-wider ${threat.text} opacity-70`}
            >
              {eventsPerHour}/hr
            </span>
          )}
        </div>

        {/* Connection status dot */}
        <div className="flex items-center gap-1.5">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              isConnected
                ? "bg-tactical-green shadow-[0_0_6px_rgba(34,197,94,0.6)]"
                : "bg-tactical-red shadow-[0_0_6px_rgba(239,68,68,0.6)]"
            }`}
          />
          <span className="hidden font-jetbrains text-[10px] uppercase tracking-wider text-tactical-muted sm:inline">
            {isConnected ? "LIVE" : "OFFLINE"}
          </span>
        </div>
      </div>
    </header>
  );
}
