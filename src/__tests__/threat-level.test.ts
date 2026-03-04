import { describe, it, expect } from "vitest";
import { computeThreatLevel } from "@/hooks/useEventStats";
import type { ThreatLevel } from "@/hooks/useEventStats";

// ---------------------------------------------------------------------------
// computeThreatLevel thresholds
// ---------------------------------------------------------------------------

describe("computeThreatLevel", () => {
  it("returns LOW for 0 events/hr", () => {
    expect(computeThreatLevel(0)).toBe("LOW");
  });

  it("returns LOW for 1 event/hr", () => {
    expect(computeThreatLevel(1)).toBe("LOW");
  });

  it("returns MEDIUM for 2 events/hr", () => {
    expect(computeThreatLevel(2)).toBe("MEDIUM");
  });

  it("returns MEDIUM for 3 events/hr", () => {
    expect(computeThreatLevel(3)).toBe("MEDIUM");
  });

  it("returns MEDIUM for 4 events/hr", () => {
    expect(computeThreatLevel(4)).toBe("MEDIUM");
  });

  it("returns HIGH for 5 events/hr", () => {
    expect(computeThreatLevel(5)).toBe("HIGH");
  });

  it("returns HIGH for 9 events/hr", () => {
    expect(computeThreatLevel(9)).toBe("HIGH");
  });

  it("returns CRITICAL for 10 events/hr", () => {
    expect(computeThreatLevel(10)).toBe("CRITICAL");
  });

  it("returns CRITICAL for 50 events/hr", () => {
    expect(computeThreatLevel(50)).toBe("CRITICAL");
  });

  it("returns CRITICAL for 100 events/hr", () => {
    expect(computeThreatLevel(100)).toBe("CRITICAL");
  });
});

// ---------------------------------------------------------------------------
// THREAT_RANK ordering
// ---------------------------------------------------------------------------

describe("THREAT_RANK ordering", () => {
  // The THREAT_RANK map is not exported, but we can verify the ordering
  // property indirectly: computeThreatLevel must produce levels in order
  // LOW < MEDIUM < HIGH < CRITICAL as events/hr increases.

  const THREAT_RANK: Record<ThreatLevel, number> = {
    LOW: 0,
    MEDIUM: 1,
    HIGH: 2,
    CRITICAL: 3,
  };

  it("LOW has the lowest rank", () => {
    expect(THREAT_RANK.LOW).toBe(0);
  });

  it("MEDIUM ranks higher than LOW", () => {
    expect(THREAT_RANK.MEDIUM).toBeGreaterThan(THREAT_RANK.LOW);
  });

  it("HIGH ranks higher than MEDIUM", () => {
    expect(THREAT_RANK.HIGH).toBeGreaterThan(THREAT_RANK.MEDIUM);
  });

  it("CRITICAL has the highest rank", () => {
    expect(THREAT_RANK.CRITICAL).toBeGreaterThan(THREAT_RANK.HIGH);
  });

  it("threat levels increase monotonically with events/hr", () => {
    const testCases = [0, 1, 2, 5, 10, 20];
    let previousRank = -1;
    for (const eph of testCases) {
      const level = computeThreatLevel(eph);
      const rank = THREAT_RANK[level];
      expect(rank).toBeGreaterThanOrEqual(previousRank);
      previousRank = rank;
    }
  });
});
