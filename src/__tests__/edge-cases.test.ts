import { describe, it, expect } from "vitest";
import {
  MOCK_EVENTS,
  getMockEvents,
  getMockStats,
  getCountryCounts,
  getEventTypeCounts,
} from "@/lib/mock-data";
import {
  EVENT_TYPE_COLORS,
  getEventTypeLabel,
} from "@/lib/event-types";
import { haversineDistance, parsePointWKT, calculateArcPoints } from "@/utils/trajectory";
import type { EventType } from "@/types/database";

// ---------------------------------------------------------------------------
// Mock data: getMockEvents
// ---------------------------------------------------------------------------

describe("getMockEvents", () => {
  it("returns all 56 events when no filters provided", () => {
    const events = getMockEvents();
    expect(events).toHaveLength(56);
  });

  it("returns all 56 events when filters are undefined", () => {
    const events = getMockEvents(undefined);
    expect(events).toHaveLength(56);
  });

  it("returns all 56 events with empty filter object", () => {
    const events = getMockEvents({});
    expect(events).toHaveLength(56);
  });

  it("filters by event type and returns only matching events", () => {
    const events = getMockEvents({ eventTypes: ["missile_strike"] });
    expect(events.length).toBeGreaterThan(0);
    expect(events.length).toBeLessThan(56);
    for (const e of events) {
      expect(e.event_type).toBe("missile_strike");
    }
  });

  it("filters by multiple event types", () => {
    const events = getMockEvents({
      eventTypes: ["missile_strike", "drone_strike"],
    });
    expect(events.length).toBeGreaterThan(0);
    for (const e of events) {
      expect(["missile_strike", "drone_strike"]).toContain(e.event_type);
    }
  });

  it("filters by country", () => {
    const events = getMockEvents({ countries: ["Iran"] });
    expect(events.length).toBeGreaterThan(0);
    for (const e of events) {
      expect(e.country).toBe("Iran");
    }
  });

  it("filters by minConfidence", () => {
    const events = getMockEvents({ minConfidence: 0.8 });
    expect(events.length).toBeGreaterThan(0);
    for (const e of events) {
      expect(e.confidence_score).toBeGreaterThanOrEqual(0.8);
    }
  });

  it("returns events sorted by newest first", () => {
    const events = getMockEvents();
    for (let i = 1; i < events.length; i++) {
      const prev = new Date(events[i - 1].event_timestamp).getTime();
      const curr = new Date(events[i].event_timestamp).getTime();
      expect(prev).toBeGreaterThanOrEqual(curr);
    }
  });

  it("returns an empty array when no events match the type filter", () => {
    // Use a non-existent type by passing something that matches nothing
    const events = getMockEvents({ eventTypes: ["nonexistent" as EventType] });
    expect(events).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Mock data: getMockStats
// ---------------------------------------------------------------------------

describe("getMockStats", () => {
  it("returns correct shape with required fields", () => {
    const stats = getMockStats();
    expect(stats).toHaveProperty("total");
    expect(stats).toHaveProperty("missiles");
    expect(stats).toHaveProperty("drones");
    expect(stats).toHaveProperty("interceptions");
  });

  it("total equals 56", () => {
    const stats = getMockStats();
    expect(stats.total).toBe(56);
  });

  it("sub-counts are non-negative numbers", () => {
    const stats = getMockStats();
    expect(stats.missiles).toBeGreaterThanOrEqual(0);
    expect(stats.drones).toBeGreaterThanOrEqual(0);
    expect(stats.interceptions).toBeGreaterThanOrEqual(0);
  });
});

// ---------------------------------------------------------------------------
// Mock data: getCountryCounts and getEventTypeCounts
// ---------------------------------------------------------------------------

describe("getCountryCounts", () => {
  it("includes Iran, Israel, and Yemen", () => {
    const counts = getCountryCounts();
    expect(counts).toHaveProperty("Iran");
    expect(counts).toHaveProperty("Israel");
    expect(counts).toHaveProperty("Yemen");
  });

  it("counts sum to 56", () => {
    const counts = getCountryCounts();
    const sum = Object.values(counts).reduce((a, b) => a + b, 0);
    expect(sum).toBe(56);
  });
});

describe("getEventTypeCounts", () => {
  it("includes all 8 event types", () => {
    const counts = getEventTypeCounts();
    const expectedTypes: EventType[] = [
      "missile_strike",
      "drone_strike",
      "missile_launch",
      "drone_launch",
      "interception",
      "military_base",
      "troop_movement",
      "infrastructure_hit",
    ];
    for (const t of expectedTypes) {
      expect(counts).toHaveProperty(t);
    }
  });

  it("each type has exactly 7 events", () => {
    const counts = getEventTypeCounts();
    for (const count of Object.values(counts)) {
      expect(count).toBe(7);
    }
  });
});

// ---------------------------------------------------------------------------
// Event types: colors and labels
// ---------------------------------------------------------------------------

describe("EVENT_TYPE_COLORS", () => {
  const ALL_EVENT_TYPES: EventType[] = [
    "missile_strike",
    "drone_strike",
    "missile_launch",
    "drone_launch",
    "interception",
    "military_base",
    "troop_movement",
    "infrastructure_hit",
  ];

  it("has a color defined for all 8 event types", () => {
    for (const t of ALL_EVENT_TYPES) {
      expect(EVENT_TYPE_COLORS[t]).toBeDefined();
      expect(typeof EVENT_TYPE_COLORS[t]).toBe("string");
    }
  });

  it("all colors are valid hex color strings", () => {
    for (const t of ALL_EVENT_TYPES) {
      expect(EVENT_TYPE_COLORS[t]).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });

  it("all colors are distinct", () => {
    const colors = Object.values(EVENT_TYPE_COLORS);
    const unique = new Set(colors);
    expect(unique.size).toBe(colors.length);
  });
});

describe("getEventTypeLabel", () => {
  const ALL_EVENT_TYPES: EventType[] = [
    "missile_strike",
    "drone_strike",
    "missile_launch",
    "drone_launch",
    "interception",
    "military_base",
    "troop_movement",
    "infrastructure_hit",
  ];

  it("returns a non-empty string for every event type", () => {
    for (const t of ALL_EVENT_TYPES) {
      const label = getEventTypeLabel(t);
      expect(typeof label).toBe("string");
      expect(label.length).toBeGreaterThan(0);
    }
  });

  it("returns human-readable labels (contains spaces or capitalized words)", () => {
    expect(getEventTypeLabel("missile_strike")).toBe("Missile Strike");
    expect(getEventTypeLabel("drone_launch")).toBe("Drone Launch");
    expect(getEventTypeLabel("infrastructure_hit")).toBe("Infrastructure Hit");
  });
});

// ---------------------------------------------------------------------------
// MOCK_EVENTS data integrity
// ---------------------------------------------------------------------------

describe("MOCK_EVENTS data integrity", () => {
  it("every event has required fields", () => {
    for (const e of MOCK_EVENTS) {
      expect(e.id).toBeDefined();
      expect(e.event_type).toBeDefined();
      expect(e.latitude).toBeDefined();
      expect(e.longitude).toBeDefined();
      expect(e.location_name).toBeDefined();
      expect(e.country).toBeDefined();
      expect(e.confidence_score).toBeDefined();
      expect(e.source_name).toBeDefined();
      expect(e.event_timestamp).toBeDefined();
    }
  });

  it("all confidence scores are between 0 and 1", () => {
    for (const e of MOCK_EVENTS) {
      expect(e.confidence_score).toBeGreaterThanOrEqual(0);
      expect(e.confidence_score).toBeLessThanOrEqual(1);
    }
  });

  it("all IDs are unique", () => {
    const ids = MOCK_EVENTS.map((e) => e.id);
    const unique = new Set(ids);
    expect(unique.size).toBe(ids.length);
  });

  it("countries are from the expected set", () => {
    const validCountries = new Set(["Iran", "Israel", "Yemen"]);
    for (const e of MOCK_EVENTS) {
      expect(validCountries.has(e.country)).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// Trajectory utils
// ---------------------------------------------------------------------------

describe("haversineDistance", () => {
  it("returns 0 for identical points", () => {
    const dist = haversineDistance([35.6892, 51.389], [35.6892, 51.389]);
    expect(dist).toBeCloseTo(0, 5);
  });

  it("calculates approximate distance between Tehran and Tel Aviv", () => {
    // Tehran (35.6892, 51.389) -> Tel Aviv (32.0853, 34.7818)
    // Real distance is approximately 1,596 km
    const dist = haversineDistance([35.6892, 51.389], [32.0853, 34.7818]);
    expect(dist).toBeGreaterThan(1500);
    expect(dist).toBeLessThan(1700);
  });

  it("calculates approximate distance between Sanaa and Aden", () => {
    // Sanaa (15.3694, 44.191) -> Aden (12.7855, 45.0187)
    // Real distance is approximately 300 km
    const dist = haversineDistance([15.3694, 44.191], [12.7855, 45.0187]);
    expect(dist).toBeGreaterThan(250);
    expect(dist).toBeLessThan(350);
  });

  it("is commutative (distance A->B equals B->A)", () => {
    const ab = haversineDistance([35.6892, 51.389], [32.0853, 34.7818]);
    const ba = haversineDistance([32.0853, 34.7818], [35.6892, 51.389]);
    expect(ab).toBeCloseTo(ba, 10);
  });
});

describe("parsePointWKT", () => {
  it("parses EWKT POINT format", () => {
    const result = parsePointWKT("SRID=4326;POINT(51.389 35.6892)");
    expect(result).not.toBeNull();
    expect(result![0]).toBeCloseTo(35.6892, 4); // lat
    expect(result![1]).toBeCloseTo(51.389, 4); // lng
  });

  it("parses plain WKT POINT format", () => {
    const result = parsePointWKT("POINT(34.7818 32.0853)");
    expect(result).not.toBeNull();
    expect(result![0]).toBeCloseTo(32.0853, 4);
    expect(result![1]).toBeCloseTo(34.7818, 4);
  });

  it("returns null for invalid input", () => {
    expect(parsePointWKT("invalid")).toBeNull();
    expect(parsePointWKT("")).toBeNull();
    expect(parsePointWKT("LINESTRING(0 0, 1 1)")).toBeNull();
  });

  it("handles negative coordinates", () => {
    const result = parsePointWKT("POINT(-73.9857 40.7484)");
    expect(result).not.toBeNull();
    expect(result![0]).toBeCloseTo(40.7484, 4);
    expect(result![1]).toBeCloseTo(-73.9857, 4);
  });
});

describe("calculateArcPoints", () => {
  it("returns numPoints + 1 points (inclusive of start and end)", () => {
    const points = calculateArcPoints([35.6892, 51.389], [32.0853, 34.7818], 20);
    expect(points).toHaveLength(21);
  });

  it("starts near the from point", () => {
    const from: [number, number] = [35.6892, 51.389];
    const to: [number, number] = [32.0853, 34.7818];
    const points = calculateArcPoints(from, to, 50);
    expect(points[0][0]).toBeCloseTo(from[0], 0);
    expect(points[0][1]).toBeCloseTo(from[1], 0);
  });

  it("ends near the to point", () => {
    const from: [number, number] = [35.6892, 51.389];
    const to: [number, number] = [32.0853, 34.7818];
    const points = calculateArcPoints(from, to, 50);
    const last = points[points.length - 1];
    expect(last[0]).toBeCloseTo(to[0], 0);
    expect(last[1]).toBeCloseTo(to[1], 0);
  });

  it("defaults to 51 points (numPoints=50)", () => {
    const points = calculateArcPoints([35.6892, 51.389], [32.0853, 34.7818]);
    expect(points).toHaveLength(51);
  });
});
