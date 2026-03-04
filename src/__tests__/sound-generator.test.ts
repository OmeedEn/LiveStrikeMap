import { describe, it, expect } from "vitest";
import {
  SEVERITY_ORDER,
  SEVERITY_LABELS,
  TacticalSoundGenerator,
  type SeverityTier,
} from "@/lib/sound-generator";

// ---------------------------------------------------------------------------
// Severity tier configuration
// ---------------------------------------------------------------------------

describe("SEVERITY_ORDER", () => {
  it("has exactly 5 severity tiers", () => {
    expect(SEVERITY_ORDER).toHaveLength(5);
  });

  it("is ordered from most severe to least severe", () => {
    expect(SEVERITY_ORDER).toEqual([
      "critical",
      "high",
      "medium",
      "low",
      "info",
    ]);
  });

  it("contains no duplicate tiers", () => {
    const unique = new Set(SEVERITY_ORDER);
    expect(unique.size).toBe(SEVERITY_ORDER.length);
  });
});

describe("SEVERITY_LABELS", () => {
  it("has a label for every severity tier", () => {
    for (const tier of SEVERITY_ORDER) {
      expect(SEVERITY_LABELS[tier]).toBeDefined();
      expect(typeof SEVERITY_LABELS[tier]).toBe("string");
      expect(SEVERITY_LABELS[tier].length).toBeGreaterThan(0);
    }
  });

  it("has distinct labels for each tier", () => {
    const labels = Object.values(SEVERITY_LABELS);
    const unique = new Set(labels);
    expect(unique.size).toBe(labels.length);
  });

  it("maps critical to 'Critical'", () => {
    expect(SEVERITY_LABELS.critical).toBe("Critical");
  });

  it("maps info to 'Info'", () => {
    expect(SEVERITY_LABELS.info).toBe("Info");
  });
});

// ---------------------------------------------------------------------------
// TacticalSoundGenerator (unit logic, no actual AudioContext)
// ---------------------------------------------------------------------------

describe("TacticalSoundGenerator", () => {
  it("defaults to muted", () => {
    const gen = new TacticalSoundGenerator();
    expect(gen.muted).toBe(true);
  });

  it("defaults volume to 0.5", () => {
    const gen = new TacticalSoundGenerator();
    expect(gen.volume).toBe(0.5);
  });

  it("clamps volume to [0, 1]", () => {
    const gen = new TacticalSoundGenerator();
    gen.volume = -0.5;
    expect(gen.volume).toBe(0);
    gen.volume = 2.5;
    expect(gen.volume).toBe(1);
    gen.volume = 0.7;
    expect(gen.volume).toBe(0.7);
  });

  it("toggleMute flips the muted state", () => {
    const gen = new TacticalSoundGenerator();
    expect(gen.muted).toBe(true);
    const result = gen.toggleMute();
    expect(gen.muted).toBe(false);
    expect(result).toBe(false);
    const result2 = gen.toggleMute();
    expect(gen.muted).toBe(true);
    expect(result2).toBe(true);
  });

  it("play returns false when muted", () => {
    const gen = new TacticalSoundGenerator();
    expect(gen.muted).toBe(true);

    const tiers: SeverityTier[] = [
      "critical",
      "high",
      "medium",
      "low",
      "info",
    ];
    for (const tier of tiers) {
      expect(gen.play(tier)).toBe(false);
    }
  });

  it("dispose can be called safely on a fresh instance", () => {
    const gen = new TacticalSoundGenerator();
    // Should not throw even when no AudioContext was created
    expect(() => gen.dispose()).not.toThrow();
  });

  it("dispose can be called multiple times without error", () => {
    const gen = new TacticalSoundGenerator();
    expect(() => {
      gen.dispose();
      gen.dispose();
    }).not.toThrow();
  });
});
