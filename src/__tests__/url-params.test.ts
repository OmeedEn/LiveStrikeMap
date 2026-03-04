import { describe, it, expect } from "vitest";
import {
  filtersToParams,
  paramsToFilters,
  filterEvents,
} from "@/hooks/useEventFilters";
import type { EventFilters } from "@/hooks/useEventFilters";
import type { EventType } from "@/types/database";

// ---------------------------------------------------------------------------
// filtersToParams
// ---------------------------------------------------------------------------

describe("filtersToParams", () => {
  const DEFAULT_FILTERS: EventFilters = {
    types: [],
    countries: [],
    minConfidence: 0,
    dateRange: [null, null],
  };

  it("produces empty URLSearchParams for default filters", () => {
    const params = filtersToParams(DEFAULT_FILTERS);
    expect(params.toString()).toBe("");
  });

  it("sets types param for selected event types", () => {
    const filters: EventFilters = {
      ...DEFAULT_FILTERS,
      types: ["missile_strike", "drone_strike"],
    };
    const params = filtersToParams(filters);
    expect(params.get("types")).toBe("missile_strike,drone_strike");
  });

  it("sets countries param for selected countries", () => {
    const filters: EventFilters = {
      ...DEFAULT_FILTERS,
      countries: ["Iran", "Israel"],
    };
    const params = filtersToParams(filters);
    expect(params.get("countries")).toBe("Iran,Israel");
  });

  it("sets confidence param when above 0", () => {
    const filters: EventFilters = {
      ...DEFAULT_FILTERS,
      minConfidence: 0.75,
    };
    const params = filtersToParams(filters);
    expect(params.get("confidence")).toBe("0.75");
  });

  it("does not set confidence param when 0", () => {
    const params = filtersToParams(DEFAULT_FILTERS);
    expect(params.has("confidence")).toBe(false);
  });

  it("sets from param when start date exists", () => {
    const filters: EventFilters = {
      ...DEFAULT_FILTERS,
      dateRange: [new Date("2026-01-15"), null],
    };
    const params = filtersToParams(filters);
    expect(params.get("from")).toBe("2026-01-15");
  });

  it("sets to param when end date exists", () => {
    const filters: EventFilters = {
      ...DEFAULT_FILTERS,
      dateRange: [null, new Date("2026-03-01")],
    };
    const params = filtersToParams(filters);
    expect(params.get("to")).toBe("2026-03-01");
  });

  it("does not set from/to params when dateRange is null", () => {
    const params = filtersToParams(DEFAULT_FILTERS);
    expect(params.has("from")).toBe(false);
    expect(params.has("to")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// paramsToFilters
// ---------------------------------------------------------------------------

describe("paramsToFilters", () => {
  it("returns default filters for empty params", () => {
    const params = new URLSearchParams("");
    const filters = paramsToFilters(params);
    expect(filters.types).toEqual([]);
    expect(filters.countries).toEqual([]);
    expect(filters.minConfidence).toBe(0);
    expect(filters.dateRange).toEqual([null, null]);
  });

  it("parses types from comma-separated string", () => {
    const params = new URLSearchParams("types=missile_strike,drone_strike");
    const filters = paramsToFilters(params);
    expect(filters.types).toEqual(["missile_strike", "drone_strike"]);
  });

  it("filters out invalid event types", () => {
    const params = new URLSearchParams("types=missile_strike,invalid_type");
    const filters = paramsToFilters(params);
    expect(filters.types).toEqual(["missile_strike"]);
  });

  it("parses countries from comma-separated string", () => {
    const params = new URLSearchParams("countries=Iran,Israel");
    const filters = paramsToFilters(params);
    expect(filters.countries).toEqual(["Iran", "Israel"]);
  });

  it("parses confidence as a number", () => {
    const params = new URLSearchParams("confidence=0.75");
    const filters = paramsToFilters(params);
    expect(filters.minConfidence).toBe(0.75);
  });

  it("ignores invalid confidence values", () => {
    const params = new URLSearchParams("confidence=abc");
    const filters = paramsToFilters(params);
    expect(filters.minConfidence).toBe(0);
  });

  it("ignores out-of-range confidence values", () => {
    const params = new URLSearchParams("confidence=1.5");
    const filters = paramsToFilters(params);
    expect(filters.minConfidence).toBe(0);
  });

  it("parses from and to dates", () => {
    const params = new URLSearchParams("from=2026-01-01&to=2026-03-01");
    const filters = paramsToFilters(params);
    expect(filters.dateRange[0]).toBeInstanceOf(Date);
    expect(filters.dateRange[1]).toBeInstanceOf(Date);
  });

  it("handles invalid date strings gracefully", () => {
    const params = new URLSearchParams("from=not-a-date");
    const filters = paramsToFilters(params);
    expect(filters.dateRange[0]).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Filter params don't overwrite replay params
// ---------------------------------------------------------------------------

describe("filter params preserve replay params", () => {
  it("replay params are not affected by filtersToParams", () => {
    // filtersToParams only produces filter-related keys
    const filters: EventFilters = {
      types: ["missile_strike"],
      countries: ["Iran"],
      minConfidence: 0.5,
      dateRange: [null, null],
    };

    const filterParams = filtersToParams(filters);

    // Simulate a URL that already has replay params
    const existingParams = new URLSearchParams(
      "replay_start=2026-01-01T00:00:00Z&replay_end=2026-01-02T00:00:00Z&replay_at=2026-01-01T12:00:00Z"
    );

    // Delete old filter keys from existing params (as the hook does)
    existingParams.delete("types");
    existingParams.delete("countries");
    existingParams.delete("confidence");
    existingParams.delete("from");
    existingParams.delete("to");

    // Merge filter params into existing
    filterParams.forEach((value, key) => {
      existingParams.set(key, value);
    });

    // Verify replay params are preserved
    expect(existingParams.get("replay_start")).toBe(
      "2026-01-01T00:00:00Z"
    );
    expect(existingParams.get("replay_end")).toBe("2026-01-02T00:00:00Z");
    expect(existingParams.get("replay_at")).toBe("2026-01-01T12:00:00Z");

    // Verify filter params are set
    expect(existingParams.get("types")).toBe("missile_strike");
    expect(existingParams.get("countries")).toBe("Iran");
    expect(existingParams.get("confidence")).toBe("0.50");
  });

  it("clearing filters does not remove replay params", () => {
    const existingParams = new URLSearchParams(
      "types=missile_strike&countries=Iran&replay_start=2026-01-01T00:00:00Z&replay_end=2026-01-02T00:00:00Z"
    );

    // Simulate clearing filters (as the hook does)
    existingParams.delete("types");
    existingParams.delete("countries");
    existingParams.delete("confidence");
    existingParams.delete("from");
    existingParams.delete("to");

    // Replay params should remain
    expect(existingParams.get("replay_start")).toBe(
      "2026-01-01T00:00:00Z"
    );
    expect(existingParams.get("replay_end")).toBe("2026-01-02T00:00:00Z");

    // Filter params should be gone
    expect(existingParams.has("types")).toBe(false);
    expect(existingParams.has("countries")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Empty filters produce clean URL
// ---------------------------------------------------------------------------

describe("empty filters produce clean URL", () => {
  it("default filters produce no URL params", () => {
    const defaultFilters: EventFilters = {
      types: [],
      countries: [],
      minConfidence: 0,
      dateRange: [null, null],
    };
    const params = filtersToParams(defaultFilters);
    expect(params.toString()).toBe("");
  });

  it("empty arrays produce no types/countries params", () => {
    const filters: EventFilters = {
      types: [],
      countries: [],
      minConfidence: 0,
      dateRange: [null, null],
    };
    const params = filtersToParams(filters);
    expect(params.has("types")).toBe(false);
    expect(params.has("countries")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// filterEvents (pure function)
// ---------------------------------------------------------------------------

describe("filterEvents", () => {
  const sampleEvents = [
    {
      id: "1",
      event_type: "missile_strike" as EventType,
      country: "Iran",
      confidence_score: 0.9,
      event_timestamp: "2026-03-04T10:00:00Z",
    },
    {
      id: "2",
      event_type: "drone_strike" as EventType,
      country: "Israel",
      confidence_score: 0.5,
      event_timestamp: "2026-03-04T08:00:00Z",
    },
    {
      id: "3",
      event_type: "interception" as EventType,
      country: "Yemen",
      confidence_score: 0.3,
      event_timestamp: "2026-03-04T06:00:00Z",
    },
  ] as import("@/types/database").ConflictEvent[];

  it("returns all events with default filters", () => {
    const defaultFilters: EventFilters = {
      types: [],
      countries: [],
      minConfidence: 0,
      dateRange: [null, null],
    };
    const result = filterEvents(sampleEvents, defaultFilters);
    expect(result).toHaveLength(3);
  });

  it("filters by type", () => {
    const filters: EventFilters = {
      types: ["missile_strike"],
      countries: [],
      minConfidence: 0,
      dateRange: [null, null],
    };
    const result = filterEvents(sampleEvents, filters);
    expect(result).toHaveLength(1);
    expect(result[0].event_type).toBe("missile_strike");
  });

  it("filters by country (case-insensitive)", () => {
    const filters: EventFilters = {
      types: [],
      countries: ["iran"],
      minConfidence: 0,
      dateRange: [null, null],
    };
    const result = filterEvents(sampleEvents, filters);
    expect(result).toHaveLength(1);
    expect(result[0].country).toBe("Iran");
  });

  it("filters by minConfidence", () => {
    const filters: EventFilters = {
      types: [],
      countries: [],
      minConfidence: 0.5,
      dateRange: [null, null],
    };
    const result = filterEvents(sampleEvents, filters);
    expect(result).toHaveLength(2);
  });
});
