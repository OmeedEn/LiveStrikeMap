/**
 * LiveStrikeMap - Analytics core journey tests.
 *
 * Tests analytics query functions and export utilities.
 * These functions operate on MOCK_EVENTS and return chart-ready data shapes.
 */

import { describe, it, expect } from "vitest";

import {
  getTimelineData,
  getRegionalData,
  getEventTypeData,
  getWeaponData,
  getSourceData,
  type TimelinePoint,
  type RegionalDataPoint,
  type EventTypeDataPoint,
  type WeaponDataPoint,
  type SourceDataPoint,
} from "@/lib/analytics-queries";

import { buildFilterSummary } from "@/utils/export";

import { MOCK_EVENTS } from "@/lib/mock-data";

// ---------------------------------------------------------------------------
// getTimelineData
// ---------------------------------------------------------------------------

describe("getTimelineData", () => {
  it("returns an array of TimelinePoint objects", () => {
    const data = getTimelineData("all");
    expect(Array.isArray(data)).toBe(true);
    // Mock events span 7 days, so there should be some data points
    expect(data.length).toBeGreaterThan(0);
  });

  it("each point has label, count, and timestamp", () => {
    const data = getTimelineData("all");
    for (const point of data) {
      expect(point).toHaveProperty("label");
      expect(point).toHaveProperty("count");
      expect(point).toHaveProperty("timestamp");
      expect(typeof point.label).toBe("string");
      expect(typeof point.count).toBe("number");
      expect(typeof point.timestamp).toBe("number");
    }
  });

  it("count values are non-negative integers", () => {
    const data = getTimelineData("all");
    for (const point of data) {
      expect(point.count).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(point.count)).toBe(true);
    }
  });

  it("timestamps are sorted in ascending order", () => {
    const data = getTimelineData("all");
    for (let i = 1; i < data.length; i++) {
      expect(data[i].timestamp).toBeGreaterThanOrEqual(data[i - 1].timestamp);
    }
  });

  it("total count across all buckets matches filtered events count", () => {
    const data = getTimelineData("all");
    const totalCount = data.reduce((sum, p) => sum + p.count, 0);
    expect(totalCount).toBe(MOCK_EVENTS.length);
  });

  it("accepts different range values without error", () => {
    expect(() => getTimelineData("24h")).not.toThrow();
    expect(() => getTimelineData("7d")).not.toThrow();
    expect(() => getTimelineData("30d")).not.toThrow();
    expect(() => getTimelineData("all")).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// getRegionalData
// ---------------------------------------------------------------------------

describe("getRegionalData", () => {
  it("returns an array of RegionalDataPoint objects", () => {
    const data = getRegionalData("all");
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThan(0);
  });

  it("each point has country, location, and count", () => {
    const data = getRegionalData("all");
    for (const point of data) {
      expect(point).toHaveProperty("country");
      expect(point).toHaveProperty("location");
      expect(point).toHaveProperty("count");
      expect(typeof point.country).toBe("string");
      expect(typeof point.location).toBe("string");
      expect(typeof point.count).toBe("number");
    }
  });

  it("is sorted by count descending", () => {
    const data = getRegionalData("all");
    for (let i = 1; i < data.length; i++) {
      expect(data[i].count).toBeLessThanOrEqual(data[i - 1].count);
    }
  });

  it("total count matches MOCK_EVENTS length", () => {
    const data = getRegionalData("all");
    const totalCount = data.reduce((sum, p) => sum + p.count, 0);
    expect(totalCount).toBe(MOCK_EVENTS.length);
  });

  it("includes all 3 target countries", () => {
    const data = getRegionalData("all");
    const countries = new Set(data.map((d) => d.country));
    expect(countries.has("Iran")).toBe(true);
    expect(countries.has("Israel")).toBe(true);
    expect(countries.has("Yemen")).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// getEventTypeData
// ---------------------------------------------------------------------------

describe("getEventTypeData", () => {
  it("returns an array of EventTypeDataPoint objects", () => {
    const data = getEventTypeData("all");
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBe(8); // all 8 event types
  });

  it("each point has type, label, count, and color", () => {
    const data = getEventTypeData("all");
    for (const point of data) {
      expect(point).toHaveProperty("type");
      expect(point).toHaveProperty("label");
      expect(point).toHaveProperty("count");
      expect(point).toHaveProperty("color");
      expect(typeof point.type).toBe("string");
      expect(typeof point.label).toBe("string");
      expect(typeof point.count).toBe("number");
      expect(point.color).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });

  it("is sorted by count descending", () => {
    const data = getEventTypeData("all");
    for (let i = 1; i < data.length; i++) {
      expect(data[i].count).toBeLessThanOrEqual(data[i - 1].count);
    }
  });

  it("total count equals MOCK_EVENTS length", () => {
    const data = getEventTypeData("all");
    const totalCount = data.reduce((sum, p) => sum + p.count, 0);
    expect(totalCount).toBe(MOCK_EVENTS.length);
  });
});

// ---------------------------------------------------------------------------
// getWeaponData
// ---------------------------------------------------------------------------

describe("getWeaponData", () => {
  it("returns an array of WeaponDataPoint objects", () => {
    const data = getWeaponData("all");
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThan(0);
  });

  it("each point has weapon and count", () => {
    const data = getWeaponData("all");
    for (const point of data) {
      expect(point).toHaveProperty("weapon");
      expect(point).toHaveProperty("count");
      expect(typeof point.weapon).toBe("string");
      expect(typeof point.count).toBe("number");
      expect(point.count).toBeGreaterThan(0);
    }
  });

  it("is sorted by count descending", () => {
    const data = getWeaponData("all");
    for (let i = 1; i < data.length; i++) {
      expect(data[i].count).toBeLessThanOrEqual(data[i - 1].count);
    }
  });

  it("total count equals MOCK_EVENTS length", () => {
    const data = getWeaponData("all");
    const totalCount = data.reduce((sum, p) => sum + p.count, 0);
    expect(totalCount).toBe(MOCK_EVENTS.length);
  });

  it("includes known weapon types from mock data", () => {
    const data = getWeaponData("all");
    const weapons = data.map((d) => d.weapon);
    // These are defined in mock-data.ts WEAPON_TYPES
    expect(weapons).toContain("Ballistic missile");
    expect(weapons).toContain("Shahed-136");
  });
});

// ---------------------------------------------------------------------------
// getSourceData
// ---------------------------------------------------------------------------

describe("getSourceData", () => {
  it("returns an array of SourceDataPoint objects", () => {
    const data = getSourceData("all");
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThan(0);
  });

  it("each point has source, count, and avgConfidence", () => {
    const data = getSourceData("all");
    for (const point of data) {
      expect(point).toHaveProperty("source");
      expect(point).toHaveProperty("count");
      expect(point).toHaveProperty("avgConfidence");
      expect(typeof point.source).toBe("string");
      expect(typeof point.count).toBe("number");
      expect(typeof point.avgConfidence).toBe("number");
    }
  });

  it("avgConfidence is between 0 and 1", () => {
    const data = getSourceData("all");
    for (const point of data) {
      expect(point.avgConfidence).toBeGreaterThanOrEqual(0);
      expect(point.avgConfidence).toBeLessThanOrEqual(1);
    }
  });

  it("is sorted by count descending", () => {
    const data = getSourceData("all");
    for (let i = 1; i < data.length; i++) {
      expect(data[i].count).toBeLessThanOrEqual(data[i - 1].count);
    }
  });

  it("includes known source names", () => {
    const data = getSourceData("all");
    const sources = data.map((d) => d.source);
    // Known sources from mock-data.ts
    expect(sources).toContain("GDELT");
    expect(sources).toContain("ACLED");
  });
});

// ---------------------------------------------------------------------------
// Export utilities (non-browser parts)
// ---------------------------------------------------------------------------

describe("buildFilterSummary", () => {
  it('returns "all" when no filters are provided', () => {
    expect(buildFilterSummary({})).toBe("all");
  });

  it('returns "all" for empty arrays', () => {
    expect(buildFilterSummary({ countries: [], types: [] })).toBe("all");
  });

  it("returns country name for single country filter", () => {
    expect(buildFilterSummary({ countries: ["Iran"] })).toBe("Iran");
  });

  it("joins multiple countries with hyphen", () => {
    expect(buildFilterSummary({ countries: ["Iran", "Israel"] })).toBe(
      "Iran-Israel"
    );
  });

  it("includes types after countries", () => {
    expect(
      buildFilterSummary({
        countries: ["Iran"],
        types: ["missile_strike"],
      })
    ).toBe("Iran-missile_strike");
  });

  it("limits to first 2 countries and first 2 types", () => {
    const summary = buildFilterSummary({
      countries: ["Iran", "Israel", "Yemen"],
      types: ["missile_strike", "drone_strike", "interception"],
    });
    // Should only include first 2 of each
    expect(summary).toBe("Iran-Israel-missile_strike-drone_strike");
  });
});
