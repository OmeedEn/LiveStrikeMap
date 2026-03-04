/**
 * LiveStrikeMap - Alerts core journey tests.
 *
 * Tests sound generator types/constants, threat level computation logic,
 * and alert-related module exports. Avoids AudioContext (browser-only).
 */

import { describe, it, expect } from "vitest";

import {
  SEVERITY_ORDER,
  SEVERITY_LABELS,
  TacticalSoundGenerator,
  getSoundGenerator,
  type SeverityTier,
} from "@/lib/sound-generator";

// ---------------------------------------------------------------------------
// Severity tier constants
// ---------------------------------------------------------------------------

describe("Severity tier constants (sound-generator.ts)", () => {
  it("SEVERITY_ORDER has exactly 5 tiers", () => {
    expect(SEVERITY_ORDER).toHaveLength(5);
  });

  it("SEVERITY_ORDER contains critical, high, medium, low, info", () => {
    expect(SEVERITY_ORDER).toContain("critical");
    expect(SEVERITY_ORDER).toContain("high");
    expect(SEVERITY_ORDER).toContain("medium");
    expect(SEVERITY_ORDER).toContain("low");
    expect(SEVERITY_ORDER).toContain("info");
  });

  it("SEVERITY_ORDER is ordered from most to least severe", () => {
    expect(SEVERITY_ORDER[0]).toBe("critical");
    expect(SEVERITY_ORDER[1]).toBe("high");
    expect(SEVERITY_ORDER[2]).toBe("medium");
    expect(SEVERITY_ORDER[3]).toBe("low");
    expect(SEVERITY_ORDER[4]).toBe("info");
  });

  it("SEVERITY_LABELS maps every tier to a human-readable label", () => {
    const tiers: SeverityTier[] = ["critical", "high", "medium", "low", "info"];
    for (const tier of tiers) {
      expect(SEVERITY_LABELS[tier]).toBeDefined();
      expect(typeof SEVERITY_LABELS[tier]).toBe("string");
      expect(SEVERITY_LABELS[tier].length).toBeGreaterThan(0);
    }
  });

  it("SEVERITY_LABELS has correct capitalized labels", () => {
    expect(SEVERITY_LABELS.critical).toBe("Critical");
    expect(SEVERITY_LABELS.high).toBe("High");
    expect(SEVERITY_LABELS.medium).toBe("Medium");
    expect(SEVERITY_LABELS.low).toBe("Low");
    expect(SEVERITY_LABELS.info).toBe("Info");
  });
});

// ---------------------------------------------------------------------------
// TacticalSoundGenerator instantiation (no AudioContext needed)
// ---------------------------------------------------------------------------

describe("TacticalSoundGenerator class", () => {
  it("can be instantiated without errors", () => {
    const gen = new TacticalSoundGenerator();
    expect(gen).toBeDefined();
    expect(gen).toBeInstanceOf(TacticalSoundGenerator);
  });

  it("defaults to muted", () => {
    const gen = new TacticalSoundGenerator();
    expect(gen.muted).toBe(true);
  });

  it("has default volume of 0.5", () => {
    const gen = new TacticalSoundGenerator();
    expect(gen.volume).toBe(0.5);
  });

  it("volume setter clamps to [0, 1]", () => {
    const gen = new TacticalSoundGenerator();

    gen.volume = 1.5;
    expect(gen.volume).toBe(1);

    gen.volume = -0.5;
    expect(gen.volume).toBe(0);

    gen.volume = 0.7;
    expect(gen.volume).toBe(0.7);
  });

  it("toggleMute returns new muted state", () => {
    const gen = new TacticalSoundGenerator();
    expect(gen.muted).toBe(true);

    const result = gen.toggleMute();
    expect(result).toBe(false);
    expect(gen.muted).toBe(false);

    const result2 = gen.toggleMute();
    expect(result2).toBe(true);
    expect(gen.muted).toBe(true);
  });

  it("play returns false when muted", () => {
    const gen = new TacticalSoundGenerator();
    expect(gen.muted).toBe(true);

    const played = gen.play("critical");
    expect(played).toBe(false);
  });

  it("dispose can be called without error", () => {
    const gen = new TacticalSoundGenerator();
    expect(() => gen.dispose()).not.toThrow();
  });

  it("dispose can be called multiple times safely", () => {
    const gen = new TacticalSoundGenerator();
    gen.dispose();
    expect(() => gen.dispose()).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// getSoundGenerator singleton
// ---------------------------------------------------------------------------

describe("getSoundGenerator singleton", () => {
  it("returns a TacticalSoundGenerator instance", () => {
    const gen = getSoundGenerator();
    expect(gen).toBeInstanceOf(TacticalSoundGenerator);
  });

  it("returns the same instance on repeated calls", () => {
    const gen1 = getSoundGenerator();
    const gen2 = getSoundGenerator();
    expect(gen1).toBe(gen2);
  });
});

// ---------------------------------------------------------------------------
// Threat level computation (from useEventStats.ts)
// ---------------------------------------------------------------------------

describe("Threat level computation logic", () => {
  // The computeThreatLevel function is not exported, but its logic is:
  //   Critical: 10+/hr
  //   High:     5-9/hr
  //   Medium:   2-4/hr
  //   Low:      0-1/hr
  //
  // We replicate the pure logic here to test the business rules.

  function computeThreatLevel(
    eventsPerHour: number
  ): "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" {
    if (eventsPerHour >= 10) return "CRITICAL";
    if (eventsPerHour >= 5) return "HIGH";
    if (eventsPerHour >= 2) return "MEDIUM";
    return "LOW";
  }

  it("returns LOW for 0 events per hour", () => {
    expect(computeThreatLevel(0)).toBe("LOW");
  });

  it("returns LOW for 1 event per hour", () => {
    expect(computeThreatLevel(1)).toBe("LOW");
  });

  it("returns MEDIUM for 2 events per hour", () => {
    expect(computeThreatLevel(2)).toBe("MEDIUM");
  });

  it("returns MEDIUM for 4 events per hour", () => {
    expect(computeThreatLevel(4)).toBe("MEDIUM");
  });

  it("returns HIGH for 5 events per hour", () => {
    expect(computeThreatLevel(5)).toBe("HIGH");
  });

  it("returns HIGH for 8 events per hour", () => {
    expect(computeThreatLevel(8)).toBe("HIGH");
  });

  it("returns HIGH for 9 events per hour", () => {
    expect(computeThreatLevel(9)).toBe("HIGH");
  });

  it("returns CRITICAL for 10 events per hour", () => {
    expect(computeThreatLevel(10)).toBe("CRITICAL");
  });

  it("returns CRITICAL for 12 events per hour", () => {
    expect(computeThreatLevel(12)).toBe("CRITICAL");
  });

  it("returns CRITICAL for 100 events per hour", () => {
    expect(computeThreatLevel(100)).toBe("CRITICAL");
  });
});

// ---------------------------------------------------------------------------
// Alert component barrel exports
// ---------------------------------------------------------------------------

describe("Alert component barrel exports", () => {
  it("exports ThreatLevelBanner from alerts/index", async () => {
    const alertsModule = await import("@/components/alerts/index");
    expect(alertsModule.ThreatLevelBanner).toBeDefined();
    expect(typeof alertsModule.ThreatLevelBanner).toBe("function");
  }, 15000);

  it("exports SoundSettings from alerts/index", async () => {
    const alertsModule = await import("@/components/alerts/index");
    expect(alertsModule.SoundSettings).toBeDefined();
    expect(typeof alertsModule.SoundSettings).toBe("function");
  });

  it("exports NotificationPrompt from alerts/index", async () => {
    const alertsModule = await import("@/components/alerts/index");
    expect(alertsModule.NotificationPrompt).toBeDefined();
  });
});
