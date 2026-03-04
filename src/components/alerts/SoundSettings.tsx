"use client";

import { useCallback, useState } from "react";
import {
  getSoundGenerator,
  SEVERITY_ORDER,
  SEVERITY_LABELS,
  type SeverityTier,
} from "@/lib/sound-generator";
import type { UseSoundAlertsReturn } from "@/hooks/useSoundAlerts";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface SoundSettingsProps {
  /** Sound alert state from useSoundAlerts hook. */
  soundAlerts: UseSoundAlertsReturn;
  /** Whether the settings panel is visible. */
  isOpen: boolean;
  /** Close the panel. */
  onClose: () => void;
}

// ---------------------------------------------------------------------------
// Severity tier color map (tactical palette)
// ---------------------------------------------------------------------------

const TIER_COLORS: Record<SeverityTier, string> = {
  critical: "#ef4444",
  high: "#f97316",
  medium: "#eab308",
  low: "#22c55e",
  info: "#6b7280",
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function SoundSettings({
  soundAlerts,
  isOpen,
  onClose,
}: SoundSettingsProps) {
  const {
    isEnabled,
    volume,
    minSeverity,
    toggleEnabled,
    setVolume,
    setMinSeverity,
  } = soundAlerts;

  const [testingTier, setTestingTier] = useState<SeverityTier | null>(null);

  const handleTest = useCallback((tier: SeverityTier) => {
    setTestingTier(tier);
    const gen = getSoundGenerator();
    gen.testPlay(tier);

    // Visual feedback for 600ms
    setTimeout(() => setTestingTier(null), 600);
  }, []);

  if (!isOpen) return null;

  return (
    <div className="absolute right-0 top-full z-50 mt-2 w-72 rounded-lg border border-tactical-green/20 bg-tactical-bg/95 shadow-lg shadow-black/40 backdrop-blur-md">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-tactical-green/10 px-4 py-3">
        <div className="flex items-center gap-2">
          {/* Speaker icon */}
          <svg
            className="h-4 w-4 text-tactical-green"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15.536 8.464a5 5 0 010 7.072M17.95 6.05a8 8 0 010 11.9M6.5 8.5H4a1 1 0 00-1 1v5a1 1 0 001 1h2.5l4.5 4V4.5l-4.5 4z"
            />
          </svg>
          <span className="font-orbitron text-xs font-bold uppercase tracking-wider text-tactical-green">
            Sound Alerts
          </span>
        </div>
        <button
          onClick={onClose}
          className="rounded p-1 text-tactical-muted transition-colors hover:bg-tactical-green/10 hover:text-tactical-green"
          aria-label="Close sound settings"
        >
          <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      <div className="space-y-4 p-4">
        {/* Enable / Disable toggle */}
        <div className="flex items-center justify-between">
          <span className="font-rajdhani text-sm font-semibold uppercase tracking-wider text-tactical-text">
            Enable Alerts
          </span>
          <button
            onClick={toggleEnabled}
            className={`relative h-6 w-11 rounded-full transition-colors duration-200 ${
              isEnabled
                ? "bg-tactical-green/60"
                : "bg-tactical-muted/30"
            }`}
            role="switch"
            aria-checked={isEnabled}
            aria-label="Toggle sound alerts"
          >
            <span
              className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
                isEnabled ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {/* Volume slider */}
        <div className={isEnabled ? "" : "pointer-events-none opacity-40"}>
          <div className="mb-2 flex items-center justify-between">
            <span className="font-rajdhani text-sm font-semibold uppercase tracking-wider text-tactical-text">
              Volume
            </span>
            <span className="font-jetbrains text-xs text-tactical-muted">
              {volume}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-tactical-border accent-tactical-green"
            aria-label="Sound volume"
          />
        </div>

        {/* Minimum severity dropdown */}
        <div className={isEnabled ? "" : "pointer-events-none opacity-40"}>
          <div className="mb-2">
            <span className="font-rajdhani text-sm font-semibold uppercase tracking-wider text-tactical-text">
              Min Severity
            </span>
          </div>
          <select
            value={minSeverity}
            onChange={(e) => setMinSeverity(e.target.value as SeverityTier)}
            className="w-full rounded border border-tactical-border bg-tactical-bg-card px-3 py-1.5 font-jetbrains text-xs text-tactical-text outline-none transition-colors focus:border-tactical-green/50"
            aria-label="Minimum severity threshold"
          >
            {SEVERITY_ORDER.map((tier) => (
              <option key={tier} value={tier}>
                {SEVERITY_LABELS[tier]}
              </option>
            ))}
          </select>
        </div>

        {/* Test buttons */}
        <div className={isEnabled ? "" : "pointer-events-none opacity-40"}>
          <div className="mb-2">
            <span className="font-rajdhani text-sm font-semibold uppercase tracking-wider text-tactical-text">
              Test Sounds
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {SEVERITY_ORDER.map((tier) => (
              <button
                key={tier}
                onClick={() => handleTest(tier)}
                className="group flex flex-col items-center gap-1 rounded border px-1 py-2 transition-all duration-150"
                style={{
                  borderColor:
                    testingTier === tier
                      ? TIER_COLORS[tier]
                      : `${TIER_COLORS[tier]}40`,
                  backgroundColor:
                    testingTier === tier
                      ? `${TIER_COLORS[tier]}20`
                      : "transparent",
                }}
                title={`Test ${SEVERITY_LABELS[tier]} sound`}
              >
                {/* Dot indicator */}
                <span
                  className="inline-block h-2 w-2 rounded-full transition-all duration-150"
                  style={{
                    backgroundColor: TIER_COLORS[tier],
                    boxShadow:
                      testingTier === tier
                        ? `0 0 8px ${TIER_COLORS[tier]}`
                        : "none",
                    transform:
                      testingTier === tier ? "scale(1.3)" : "scale(1)",
                  }}
                />
                {/* Label */}
                <span
                  className="text-center font-rajdhani text-[9px] font-semibold uppercase leading-none tracking-wider"
                  style={{ color: TIER_COLORS[tier] }}
                >
                  {SEVERITY_LABELS[tier].slice(0, 4)}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Footer hint */}
      <div className="border-t border-tactical-green/10 px-4 py-2">
        <p className="font-jetbrains text-[9px] leading-relaxed text-tactical-muted">
          10s cooldown per tier to prevent flooding. Sounds are generated
          programmatically via Web Audio API.
        </p>
      </div>
    </div>
  );
}
