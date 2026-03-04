"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import type { ConflictEvent, EventType } from "@/types/database";
import {
  getSoundGenerator,
  SEVERITY_ORDER,
  type SeverityTier,
} from "@/lib/sound-generator";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const STORAGE_KEY = "livestrikemap_sound_settings";

/** Default settings -- muted by default so the user must opt in. */
const DEFAULT_SETTINGS: SoundSettings = {
  enabled: false,
  volume: 50,
  minSeverity: "medium" as SeverityTier,
};

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface SoundSettings {
  enabled: boolean;
  /** Volume as a 0-100 integer percentage. */
  volume: number;
  /** Minimum severity tier required to trigger a sound. */
  minSeverity: SeverityTier;
}

export interface UseSoundAlertsReturn {
  isEnabled: boolean;
  volume: number;
  minSeverity: SeverityTier;
  toggleEnabled: () => void;
  setVolume: (_v: number) => void;
  setMinSeverity: (_s: SeverityTier) => void;
}

// ---------------------------------------------------------------------------
// Severity classification
// ---------------------------------------------------------------------------

/** High-severity event types (kinetic / direct strikes). */
const CRITICAL_TYPES: Set<EventType> = new Set([
  "missile_strike",
  "drone_strike",
]);

const HIGH_TYPES: Set<EventType> = new Set([
  "missile_launch",
  "drone_launch",
  "infrastructure_hit",
]);

const MEDIUM_TYPES: Set<EventType> = new Set([
  "interception",
  "troop_movement",
]);

const LOW_TYPES: Set<EventType> = new Set(["military_base"]);

/**
 * Classify a conflict event into a severity tier based on its event_type
 * and confidence_score. Higher confidence can promote a tier.
 */
function classifyEvent(event: ConflictEvent): SeverityTier {
  const { event_type, confidence_score } = event;

  // Base tier from event type
  let tier: SeverityTier = "info";

  if (CRITICAL_TYPES.has(event_type)) {
    tier = "critical";
  } else if (HIGH_TYPES.has(event_type)) {
    tier = "high";
  } else if (MEDIUM_TYPES.has(event_type)) {
    tier = "medium";
  } else if (LOW_TYPES.has(event_type)) {
    tier = "low";
  }

  // High confidence can promote by one tier (except already critical)
  if (confidence_score >= 0.85 && tier !== "critical") {
    const idx = SEVERITY_ORDER.indexOf(tier);
    if (idx > 0) {
      tier = SEVERITY_ORDER[idx - 1];
    }
  }

  // Low confidence can demote by one tier (except already info)
  if (confidence_score < 0.3 && tier !== "info") {
    const idx = SEVERITY_ORDER.indexOf(tier);
    if (idx < SEVERITY_ORDER.length - 1) {
      tier = SEVERITY_ORDER[idx + 1];
    }
  }

  return tier;
}

/**
 * Check if the given tier meets the minimum severity threshold.
 * e.g., if minSeverity is "medium", then "critical", "high", and "medium" pass.
 */
function meetsThreshold(
  tier: SeverityTier,
  minSeverity: SeverityTier
): boolean {
  const tierIdx = SEVERITY_ORDER.indexOf(tier);
  const minIdx = SEVERITY_ORDER.indexOf(minSeverity);
  return tierIdx <= minIdx;
}

// ---------------------------------------------------------------------------
// localStorage helpers
// ---------------------------------------------------------------------------

function loadSettings(): SoundSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;

    const parsed = JSON.parse(raw) as Partial<SoundSettings>;
    return {
      enabled: typeof parsed.enabled === "boolean" ? parsed.enabled : false,
      volume:
        typeof parsed.volume === "number"
          ? Math.max(0, Math.min(100, parsed.volume))
          : 50,
      minSeverity:
        parsed.minSeverity && SEVERITY_ORDER.includes(parsed.minSeverity)
          ? parsed.minSeverity
          : "medium",
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(settings: SoundSettings): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // localStorage may be full or unavailable -- silently ignore
  }
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

/**
 * Connect real-time conflict events to the tactical sound alert system.
 *
 * Pass `newEvent` from the EventContext so the hook triggers a sound
 * whenever a new event arrives.
 */
export function useSoundAlerts(
  newEvent: ConflictEvent | null
): UseSoundAlertsReturn {
  const [settings, setSettings] = useState<SoundSettings>(DEFAULT_SETTINGS);
  const initialised = useRef(false);
  const lastEventId = useRef<string | null>(null);

  // Load settings from localStorage on mount
  useEffect(() => {
    const loaded = loadSettings();
    setSettings(loaded);
    initialised.current = true;

    const gen = getSoundGenerator();
    gen.volume = loaded.volume / 100;
    gen.muted = !loaded.enabled;
  }, []);

  // Persist settings whenever they change (skip first render)
  useEffect(() => {
    if (!initialised.current) return;
    saveSettings(settings);

    const gen = getSoundGenerator();
    gen.volume = settings.volume / 100;
    gen.muted = !settings.enabled;
  }, [settings]);

  // React to new events
  useEffect(() => {
    if (!newEvent) return;
    if (!settings.enabled) return;
    if (newEvent.id === lastEventId.current) return;

    lastEventId.current = newEvent.id;

    const tier = classifyEvent(newEvent);
    if (!meetsThreshold(tier, settings.minSeverity)) return;

    const gen = getSoundGenerator();
    gen.play(tier);
  }, [newEvent, settings.enabled, settings.minSeverity]);

  // -------------------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------------------

  const toggleEnabled = useCallback(() => {
    setSettings((prev) => {
      const next = { ...prev, enabled: !prev.enabled };
      // Initialise AudioContext on first enable (requires user gesture)
      if (next.enabled) {
        const gen = getSoundGenerator();
        gen.muted = false;
        gen.volume = next.volume / 100;
      }
      return next;
    });
  }, []);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(v)));
    setSettings((prev) => ({ ...prev, volume: clamped }));
  }, []);

  const setMinSeverity = useCallback((s: SeverityTier) => {
    setSettings((prev) => ({ ...prev, minSeverity: s }));
  }, []);

  return {
    isEnabled: settings.enabled,
    volume: settings.volume,
    minSeverity: settings.minSeverity,
    toggleEnabled,
    setVolume,
    setMinSeverity,
  };
}
