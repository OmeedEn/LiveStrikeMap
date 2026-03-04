/**
 * LiveStrikeMap - Event feed core journey tests.
 *
 * Tests feed-related modules: EventCard, EventTypeIcon, ConfidenceBadge,
 * FilterBar, and mock data helpers. Focuses on testable logic and data
 * shapes rather than rendering internals.
 */

import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";

import {
  getMockEvents,
  getMockStats,
  MOCK_EVENTS,
  getCountryCounts,
  getEventTypeCounts,
} from "@/lib/mock-data";

import type { ConflictEvent, EventType, ConfidenceLabel } from "@/types/database";

// ---------------------------------------------------------------------------
// Mock data shape tests
// ---------------------------------------------------------------------------

describe("Mock data (mock-data.ts)", () => {
  it("MOCK_EVENTS contains exactly 56 events", () => {
    expect(MOCK_EVENTS).toHaveLength(56);
  });

  it("every mock event has required ConflictEvent fields", () => {
    for (const event of MOCK_EVENTS) {
      expect(event.id).toBeTruthy();
      expect(event.event_type).toBeTruthy();
      expect(event.latitude).toEqual(expect.any(Number));
      expect(event.longitude).toEqual(expect.any(Number));
      expect(event.location_name).toBeTruthy();
      expect(event.country).toBeTruthy();
      expect(event.source_name).toBeTruthy();
      expect(event.confidence_score).toEqual(expect.any(Number));
      expect(event.confidence_label).toBeTruthy();
      expect(event.event_timestamp).toBeTruthy();
    }
  });

  it("confidence_score is between 0 and 1 for all events", () => {
    for (const event of MOCK_EVENTS) {
      expect(event.confidence_score).toBeGreaterThanOrEqual(0);
      expect(event.confidence_score).toBeLessThanOrEqual(1);
    }
  });

  it("confidence_label matches expected enum values", () => {
    const validLabels: ConfidenceLabel[] = [
      "confirmed",
      "high",
      "medium",
      "low",
      "unverified",
    ];
    for (const event of MOCK_EVENTS) {
      expect(validLabels).toContain(event.confidence_label);
    }
  });

  it("contains events from all 3 target countries", () => {
    const countries = new Set(MOCK_EVENTS.map((e) => e.country));
    expect(countries.has("Iran")).toBe(true);
    expect(countries.has("Israel")).toBe(true);
    expect(countries.has("Yemen")).toBe(true);
  });

  it("contains all 8 event types", () => {
    const types = new Set(MOCK_EVENTS.map((e) => e.event_type));
    expect(types.size).toBe(8);
  });
});

// ---------------------------------------------------------------------------
// getMockEvents filter function
// ---------------------------------------------------------------------------

describe("getMockEvents filter function", () => {
  it("returns all 56 events with no filters", () => {
    const events = getMockEvents();
    expect(events).toHaveLength(56);
  });

  it("filters by event type", () => {
    const events = getMockEvents({ eventTypes: ["missile_strike"] });
    expect(events.length).toBeGreaterThan(0);
    expect(events.length).toBeLessThan(56);
    for (const event of events) {
      expect(event.event_type).toBe("missile_strike");
    }
  });

  it("filters by country", () => {
    const events = getMockEvents({ countries: ["Iran"] });
    expect(events.length).toBeGreaterThan(0);
    for (const event of events) {
      expect(event.country).toBe("Iran");
    }
  });

  it("filters by minimum confidence", () => {
    const events = getMockEvents({ minConfidence: 0.8 });
    for (const event of events) {
      expect(event.confidence_score).toBeGreaterThanOrEqual(0.8);
    }
  });

  it("returns events sorted by timestamp descending (newest first)", () => {
    const events = getMockEvents();
    for (let i = 1; i < events.length; i++) {
      const prev = new Date(events[i - 1].event_timestamp).getTime();
      const curr = new Date(events[i].event_timestamp).getTime();
      expect(prev).toBeGreaterThanOrEqual(curr);
    }
  });

  it("supports combining multiple filters", () => {
    const events = getMockEvents({
      eventTypes: ["drone_strike", "drone_launch"],
      countries: ["Yemen"],
    });
    for (const event of events) {
      expect(["drone_strike", "drone_launch"]).toContain(event.event_type);
      expect(event.country).toBe("Yemen");
    }
  });
});

// ---------------------------------------------------------------------------
// getMockStats
// ---------------------------------------------------------------------------

describe("getMockStats", () => {
  it("returns correct shape with total, missiles, drones, interceptions", () => {
    const stats = getMockStats();
    expect(stats).toHaveProperty("total");
    expect(stats).toHaveProperty("missiles");
    expect(stats).toHaveProperty("drones");
    expect(stats).toHaveProperty("interceptions");
    expect(typeof stats.total).toBe("number");
    expect(typeof stats.missiles).toBe("number");
    expect(typeof stats.drones).toBe("number");
    expect(typeof stats.interceptions).toBe("number");
  });

  it("total equals 56 (all mock events)", () => {
    const stats = getMockStats();
    expect(stats.total).toBe(56);
  });

  it("subcategories sum is less than or equal to total", () => {
    const stats = getMockStats();
    expect(stats.missiles + stats.drones + stats.interceptions).toBeLessThanOrEqual(
      stats.total
    );
  });
});

// ---------------------------------------------------------------------------
// getCountryCounts / getEventTypeCounts
// ---------------------------------------------------------------------------

describe("getCountryCounts", () => {
  it("returns counts for Iran, Israel, and Yemen", () => {
    const counts = getCountryCounts();
    expect(counts["Iran"]).toBeGreaterThan(0);
    expect(counts["Israel"]).toBeGreaterThan(0);
    expect(counts["Yemen"]).toBeGreaterThan(0);
  });

  it("counts sum to 56", () => {
    const counts = getCountryCounts();
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    expect(total).toBe(56);
  });
});

describe("getEventTypeCounts", () => {
  it("returns counts for all 8 event types", () => {
    const counts = getEventTypeCounts();
    expect(Object.keys(counts)).toHaveLength(8);
  });

  it("each event type has 7 events (56 / 8)", () => {
    const counts = getEventTypeCounts();
    for (const count of Object.values(counts)) {
      expect(count).toBe(7);
    }
  });
});

// ---------------------------------------------------------------------------
// Feed component barrel exports
// ---------------------------------------------------------------------------

describe("Feed component barrel exports", () => {
  it("exports EventCard from feed/index", async () => {
    const feedModule = await import("@/components/feed/index");
    expect(feedModule.EventCard).toBeDefined();
    // EventCard is wrapped in React.memo, so typeof is "object" not "function"
    expect(["function", "object"]).toContain(typeof feedModule.EventCard);
  }, 15000);

  it("exports EventTypeIcon from feed/index", async () => {
    const feedModule = await import("@/components/feed/index");
    expect(feedModule.EventTypeIcon).toBeDefined();
    expect(typeof feedModule.EventTypeIcon).toBe("function");
  }, 15000);

  it("exports ConfidenceBadge from feed/index", async () => {
    const feedModule = await import("@/components/feed/index");
    expect(feedModule.ConfidenceBadge).toBeDefined();
    expect(typeof feedModule.ConfidenceBadge).toBe("function");
  });

  it("exports FilterBar from feed/index", async () => {
    const feedModule = await import("@/components/feed/index");
    expect(feedModule.FilterBar).toBeDefined();
    expect(typeof feedModule.FilterBar).toBe("function");
  });

  it("exports EventFeed from feed/index", async () => {
    const feedModule = await import("@/components/feed/index");
    expect(feedModule.EventFeed).toBeDefined();
    expect(typeof feedModule.EventFeed).toBe("function");
  });
});

// ---------------------------------------------------------------------------
// EventTypeIcon renders an SVG for each event type
// ---------------------------------------------------------------------------

describe("EventTypeIcon component", () => {
  const allTypes: EventType[] = [
    "missile_strike",
    "drone_strike",
    "missile_launch",
    "drone_launch",
    "interception",
    "military_base",
    "troop_movement",
    "infrastructure_hit",
  ];

  it("renders an SVG element for each event type", async () => {
    const { default: EventTypeIcon } = await import(
      "@/components/feed/EventTypeIcon"
    );
    for (const eventType of allTypes) {
      const { container } = render(
        EventTypeIcon({ eventType, size: 16 })
      );
      const svg = container.querySelector("svg");
      expect(svg).toBeTruthy();
    }
  });
});

// ---------------------------------------------------------------------------
// ConfidenceBadge label thresholds
// ---------------------------------------------------------------------------

describe("ConfidenceBadge label thresholds", () => {
  // The component uses getConfidenceConfig internally:
  //   >0.8 = HIGH, >0.5 = MED, >0.3 = LOW, else UNVER
  // When showPercent=false, it shows the label text.

  it("shows HIGH label for score > 0.8", async () => {
    const { default: ConfidenceBadge } = await import(
      "@/components/feed/ConfidenceBadge"
    );
    const { container } = render(
      ConfidenceBadge({ score: 0.9, showPercent: false })
    );
    expect(container.textContent).toContain("HIGH");
  });

  it("shows MED label for score 0.6 (between 0.5 and 0.8)", async () => {
    const { default: ConfidenceBadge } = await import(
      "@/components/feed/ConfidenceBadge"
    );
    const { container } = render(
      ConfidenceBadge({ score: 0.6, showPercent: false })
    );
    expect(container.textContent).toContain("MED");
  });

  it("shows LOW label for score 0.35 (between 0.3 and 0.5)", async () => {
    const { default: ConfidenceBadge } = await import(
      "@/components/feed/ConfidenceBadge"
    );
    const { container } = render(
      ConfidenceBadge({ score: 0.35, showPercent: false })
    );
    expect(container.textContent).toContain("LOW");
  });

  it("shows UNVER label for score 0.2 (<= 0.3)", async () => {
    const { default: ConfidenceBadge } = await import(
      "@/components/feed/ConfidenceBadge"
    );
    const { container } = render(
      ConfidenceBadge({ score: 0.2, showPercent: false })
    );
    expect(container.textContent).toContain("UNVER");
  });

  it("shows percentage when showPercent is true (default)", async () => {
    const { default: ConfidenceBadge } = await import(
      "@/components/feed/ConfidenceBadge"
    );
    const { container } = render(
      ConfidenceBadge({ score: 0.75 })
    );
    expect(container.textContent).toContain("75%");
  });
});
