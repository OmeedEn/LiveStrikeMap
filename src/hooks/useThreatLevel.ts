"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useEventStats } from "@/hooks/useEventStats";
import type { ThreatLevel } from "@/hooks/useEventStats";
import { getSoundGenerator } from "@/lib/sound-generator";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface UseThreatLevelReturn {
  /** Current threat level computed from rolling 1-hour event window. */
  threatLevel: ThreatLevel;
  /** Events counted in the last hour (for display). */
  eventsPerHour: number;
  /** True when threat level has just escalated (e.g., MEDIUM -> HIGH). */
  isEscalating: boolean;
  /** Previous threat level before the latest change. */
  previousLevel: ThreatLevel | null;
  /** Whether the threat-level banner should be visible. */
  showBanner: boolean;
  /** Dismiss the banner (hides until the next escalation). */
  dismissBanner: () => void;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Numeric rank for each threat level. Higher = more severe.
 */
const THREAT_RANK: Record<ThreatLevel, number> = {
  LOW: 0,
  MEDIUM: 1,
  HIGH: 2,
  CRITICAL: 3,
};

/**
 * Only HIGH and CRITICAL levels warrant a full-width banner.
 */
function shouldShowBanner(level: ThreatLevel): boolean {
  return level === "HIGH" || level === "CRITICAL";
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

/**
 * Tracks global threat-level changes and manages the alert banner.
 *
 * Delegates all threat-level computation to `useEventStats` -- this hook
 * purely manages escalation detection, banner visibility, and sound triggers.
 */
export function useThreatLevel(): UseThreatLevelReturn {
  const { threatLevel, eventsPerHour } = useEventStats();

  const [showBanner, setShowBanner] = useState(false);
  const [isEscalating, setIsEscalating] = useState(false);

  // Track the previous threat level across renders
  const prevLevelRef = useRef<ThreatLevel | null>(null);
  const [previousLevel, setPreviousLevel] = useState<ThreatLevel | null>(null);

  // Track the level at which the banner was last dismissed to avoid
  // re-showing the banner at the same level after dismiss
  const dismissedAtRef = useRef<ThreatLevel | null>(null);

  useEffect(() => {
    const prev = prevLevelRef.current;

    // Skip the very first render (no previous level to compare against)
    if (prev === null) {
      prevLevelRef.current = threatLevel;

      // If we mount directly into HIGH/CRITICAL, show the banner immediately
      if (shouldShowBanner(threatLevel)) {
        setShowBanner(true);
      }
      return;
    }

    // Detect escalation: current level is strictly higher than previous
    const escalated = THREAT_RANK[threatLevel] > THREAT_RANK[prev];

    if (escalated) {
      setPreviousLevel(prev);
      setIsEscalating(true);

      // Reset dismissed state -- escalation always re-shows the banner
      dismissedAtRef.current = null;

      if (shouldShowBanner(threatLevel)) {
        setShowBanner(true);
      }

      // Play escalation sound (uses the "high" or "critical" tier)
      try {
        const gen = getSoundGenerator();
        if (!gen.muted) {
          const tier = threatLevel === "CRITICAL" ? "critical" : "high";
          gen.play(tier);
        }
      } catch {
        // Sound may not be available -- silently ignore
      }

      // Clear the escalating flag after a short visual pulse
      const timer = setTimeout(() => setIsEscalating(false), 3000);
      return () => clearTimeout(timer);
    }

    // De-escalation: level dropped
    const deescalated = THREAT_RANK[threatLevel] < THREAT_RANK[prev];
    if (deescalated) {
      setPreviousLevel(prev);
      setIsEscalating(false);
      dismissedAtRef.current = null;

      // Hide banner if no longer HIGH/CRITICAL
      if (!shouldShowBanner(threatLevel)) {
        setShowBanner(false);
      }
    }

    prevLevelRef.current = threatLevel;
  }, [threatLevel]);

  const dismissBanner = useCallback(() => {
    setShowBanner(false);
    dismissedAtRef.current = threatLevel;
  }, [threatLevel]);

  return {
    threatLevel,
    eventsPerHour,
    isEscalating,
    previousLevel,
    showBanner,
    dismissBanner,
  };
}
