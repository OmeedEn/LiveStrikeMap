"use client";

import { useState, useRef, useEffect } from "react";
import { StatsBar } from "@/components/stats";
import { useEventStats } from "@/hooks/useEventStats";
import type { ThreatLevel } from "@/hooks/useEventStats";
import SoundSettings from "@/components/alerts/SoundSettings";
import type { UseSoundAlertsReturn } from "@/hooks/useSoundAlerts";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface TopBarProps {
  /** Override connection status (from EventContext). */
  isConnected?: boolean;
  /** Sound alert state (from useSoundAlerts hook). */
  soundAlerts?: UseSoundAlertsReturn;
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

export default function TopBar({
  isConnected = false,
  soundAlerts,
}: TopBarProps) {
  const { stats, threatLevel, eventsPerHour } = useEventStats();
  const threat = threatColors[threatLevel];

  // Sound settings panel state
  const [soundPanelOpen, setSoundPanelOpen] = useState(false);
  const soundBtnRef = useRef<HTMLDivElement>(null);

  // Close panel on outside click
  useEffect(() => {
    if (!soundPanelOpen) return;

    function handleClickOutside(e: MouseEvent) {
      if (
        soundBtnRef.current &&
        !soundBtnRef.current.contains(e.target as Node)
      ) {
        setSoundPanelOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [soundPanelOpen]);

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

      {/* Right: Sound toggle + Threat level + connection */}
      <div className="ml-auto flex items-center gap-3">
        {/* Sound alert toggle button */}
        {soundAlerts && (
          <div ref={soundBtnRef} className="relative">
            <button
              onClick={() => setSoundPanelOpen((p) => !p)}
              className={`flex items-center gap-1 rounded px-2 py-1 transition-colors duration-200 ${
                soundAlerts.isEnabled
                  ? "bg-tactical-green/15 text-tactical-green hover:bg-tactical-green/25"
                  : "text-tactical-muted hover:bg-tactical-green/10 hover:text-tactical-text"
              }`}
              title={
                soundAlerts.isEnabled
                  ? "Sound alerts enabled"
                  : "Sound alerts disabled"
              }
              aria-label="Sound alert settings"
            >
              {/* Speaker icon */}
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                {soundAlerts.isEnabled ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15.536 8.464a5 5 0 010 7.072M17.95 6.05a8 8 0 010 11.9M6.5 8.5H4a1 1 0 00-1 1v5a1 1 0 001 1h2.5l4.5 4V4.5l-4.5 4z"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707A1 1 0 0112 5v14a1 1 0 01-1.707.707L5.586 15zM17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"
                  />
                )}
              </svg>
              <span className="hidden font-jetbrains text-[10px] uppercase tracking-wider sm:inline">
                {soundAlerts.isEnabled ? "ON" : "OFF"}
              </span>
            </button>

            {/* Sound settings dropdown panel */}
            <SoundSettings
              soundAlerts={soundAlerts}
              isOpen={soundPanelOpen}
              onClose={() => setSoundPanelOpen(false)}
            />
          </div>
        )}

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
