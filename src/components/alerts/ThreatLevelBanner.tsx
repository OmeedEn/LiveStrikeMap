"use client";

import type { ThreatLevel } from "@/hooks/useEventStats";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface ThreatLevelBannerProps {
  /** Current computed threat level. */
  threatLevel: ThreatLevel;
  /** Events counted in the rolling 1-hour window. */
  eventsPerHour: number;
  /** Whether the threat level is currently escalating. */
  isEscalating: boolean;
  /** Previous threat level (for escalation message). */
  previousLevel: ThreatLevel | null;
  /** Callback to dismiss the banner. */
  onDismiss: () => void;
}

// ---------------------------------------------------------------------------
// Banner configuration per level
// ---------------------------------------------------------------------------

const BANNER_CONFIG: Record<
  "HIGH" | "CRITICAL",
  {
    bg: string;
    border: string;
    text: string;
    icon: string;
    label: string;
    description: string;
  }
> = {
  CRITICAL: {
    bg: "threat-banner-critical",
    border: "border-red-500/50",
    text: "text-white",
    icon: "\u26A0", // Warning sign
    label: "THREAT LEVEL: CRITICAL",
    description: "Multiple active engagements detected. Maximum alert status.",
  },
  HIGH: {
    bg: "bg-gradient-to-r from-orange-600 to-amber-600",
    border: "border-orange-400/50",
    text: "text-white",
    icon: "\u26A0", // Warning sign
    label: "THREAT LEVEL: HIGH",
    description:
      "Elevated conflict activity detected. Monitoring situation closely.",
  },
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Full-width alert banner displayed above the TopBar when threat level
 * reaches HIGH or CRITICAL.
 *
 * - CRITICAL: Flashing red background (CSS animation), white text
 * - HIGH: Solid orange/amber gradient, white text
 * - Dismissable with X button; reappears on escalation
 */
export default function ThreatLevelBanner({
  threatLevel,
  eventsPerHour,
  isEscalating,
  previousLevel,
  onDismiss,
}: ThreatLevelBannerProps) {
  // Only render for HIGH and CRITICAL
  if (threatLevel !== "HIGH" && threatLevel !== "CRITICAL") {
    return null;
  }

  const config = BANNER_CONFIG[threatLevel];

  return (
    <>
      {/* Inject CSS animation for critical flashing */}
      <style jsx global>{`
        @keyframes criticalFlash {
          0%,
          100% {
            background-color: rgba(220, 38, 38, 0.95);
          }
          50% {
            background-color: rgba(153, 27, 27, 0.95);
          }
        }

        .threat-banner-critical {
          animation: criticalFlash 1.5s ease-in-out infinite;
        }

        @keyframes bannerSlideIn {
          from {
            transform: translateY(-100%);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }

        .threat-banner-enter {
          animation: bannerSlideIn 0.3s ease-out;
        }
      `}</style>

      <div
        role="alert"
        aria-live="assertive"
        className={`threat-banner-enter relative z-[60] flex w-full items-center justify-between border-b px-4 py-2 ${config.bg} ${config.border} ${config.text}`}
      >
        {/* Left section: Icon + threat info */}
        <div className="flex items-center gap-3">
          {/* Warning icon */}
          <span
            className={`text-lg ${threatLevel === "CRITICAL" ? "animate-pulse" : ""}`}
            aria-hidden="true"
          >
            {config.icon}
          </span>

          {/* Threat label + details */}
          <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
            <span className="font-orbitron text-xs font-bold tracking-[0.2em] sm:text-sm">
              {config.label}
            </span>

            <div className="flex items-center gap-2">
              {/* Events per hour counter */}
              <span className="rounded bg-black/20 px-1.5 py-0.5 font-jetbrains text-[10px] font-semibold tracking-wider sm:text-xs">
                {eventsPerHour} EVENT{eventsPerHour !== 1 ? "S" : ""}/HR
              </span>

              {/* Escalation indicator */}
              {isEscalating && previousLevel && (
                <span className="hidden font-jetbrains text-[10px] tracking-wider opacity-80 sm:inline">
                  ESCALATED FROM {previousLevel}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right section: Description (hidden on mobile) + Dismiss */}
        <div className="flex items-center gap-3">
          <span className="hidden font-rajdhani text-xs tracking-wide opacity-80 lg:inline">
            {config.description}
          </span>

          {/* Dismiss button */}
          <button
            onClick={onDismiss}
            className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded transition-colors hover:bg-white/20"
            aria-label="Dismiss threat level banner"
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
      </div>
    </>
  );
}
