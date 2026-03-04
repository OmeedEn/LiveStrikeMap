import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { buildFilterSummary } from "@/utils/export";
import type { ConflictEvent } from "@/types/database";

// ---------------------------------------------------------------------------
// Mock browser APIs that jsdom does not fully implement
// ---------------------------------------------------------------------------

const mockClick = vi.fn();
const mockCreateObjectURL = vi.fn(() => "blob:mock-url");
const mockRevokeObjectURL = vi.fn();

// Assign URL stubs before any import of export.ts
globalThis.URL.createObjectURL = mockCreateObjectURL;
globalThis.URL.revokeObjectURL = mockRevokeObjectURL;

beforeEach(() => {
  mockClick.mockClear();
  mockCreateObjectURL.mockClear();
  mockRevokeObjectURL.mockClear();

  // Mock document.createElement to return a clickable anchor stub
  vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
    if (tag === "a") {
      return {
        href: "",
        download: "",
        style: { display: "" },
        click: mockClick,
      } as unknown as HTMLElement;
    }
    return document.createElement(tag);
  });
  vi.spyOn(document.body, "appendChild").mockImplementation(
    (node) => node as HTMLElement
  );
  vi.spyOn(document.body, "removeChild").mockImplementation(
    (node) => node as HTMLElement
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// Helper: build a minimal ConflictEvent for testing
// ---------------------------------------------------------------------------

function makeEvent(overrides: Partial<ConflictEvent> = {}): ConflictEvent {
  return {
    id: "test-id-001",
    event_type: "missile_strike",
    location: "SRID=4326;POINT(51.389 35.6892)",
    latitude: 35.6892,
    longitude: 51.389,
    location_name: "Tehran",
    country: "Iran",
    description: "Test event description",
    weapon_type: "Ballistic missile",
    source_id: null,
    source_name: "GDELT",
    source_url: null,
    confidence_score: 0.85,
    confidence_label: "confirmed",
    casualties_reported: null,
    is_confirmed: true,
    flight_path: null,
    launch_location: null,
    launch_location_name: null,
    raw_data: null,
    corroboration_count: 2,
    event_timestamp: "2026-03-04T10:00:00.000Z",
    created_at: "2026-03-04T10:00:00.000Z",
    updated_at: "2026-03-04T10:00:00.000Z",
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// exportToCSV
// ---------------------------------------------------------------------------

describe("exportToCSV", () => {
  let exportToCSV: typeof import("@/utils/export").exportToCSV;

  beforeEach(async () => {
    const mod = await import("@/utils/export");
    exportToCSV = mod.exportToCSV;
  });

  it("does not throw for an empty array", () => {
    expect(() => exportToCSV([], "test")).not.toThrow();
  });

  it("does not create a download for empty array (early return)", () => {
    exportToCSV([], "test");
    expect(mockCreateObjectURL).not.toHaveBeenCalled();
  });

  it("creates a download for non-empty events", () => {
    const events = [makeEvent()];
    exportToCSV(events, "test");
    expect(mockCreateObjectURL).toHaveBeenCalled();
    expect(mockClick).toHaveBeenCalled();
  });

  it("passes a Blob to createObjectURL", () => {
    const events = [makeEvent({ description: "City A, City B" })];
    exportToCSV(events, "test");
    expect(mockCreateObjectURL).toHaveBeenCalled();
    const blobArg = (mockCreateObjectURL.mock.calls as unknown[][])[0][0];
    expect(blobArg).toBeInstanceOf(Blob);
  });

  it("handles events with special characters in descriptions", () => {
    const events = [makeEvent({ description: 'Said "hello", friend' })];
    expect(() => exportToCSV(events, "test")).not.toThrow();
    expect(mockCreateObjectURL).toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// exportToJSON
// ---------------------------------------------------------------------------

describe("exportToJSON", () => {
  let exportToJSON: typeof import("@/utils/export").exportToJSON;

  beforeEach(async () => {
    const mod = await import("@/utils/export");
    exportToJSON = mod.exportToJSON;
  });

  it("does not throw for an empty array", () => {
    expect(() => exportToJSON([], "test")).not.toThrow();
  });

  it("does not create a download for empty array (early return)", () => {
    exportToJSON([], "test");
    expect(mockCreateObjectURL).not.toHaveBeenCalled();
  });

  it("creates a download for non-empty events", () => {
    const events = [makeEvent()];
    exportToJSON(events, "test");
    expect(mockCreateObjectURL).toHaveBeenCalled();
    expect(mockClick).toHaveBeenCalled();
  });

  it("passes a Blob to createObjectURL for multiple events", () => {
    const events = [makeEvent(), makeEvent({ id: "test-id-002" })];
    exportToJSON(events, "test");
    expect(mockCreateObjectURL).toHaveBeenCalled();
    const blobArg = (mockCreateObjectURL.mock.calls as unknown[][])[0][0];
    expect(blobArg).toBeInstanceOf(Blob);
  });
});

// ---------------------------------------------------------------------------
// CSV escaping logic (direct unit tests using local re-implementation)
// ---------------------------------------------------------------------------

describe("CSV escaping logic", () => {
  // Re-implementation of the internal escapeCsvCell function for direct
  // unit testing, since the original is not exported.
  function escapeCsvCell(value: unknown): string {
    if (value === null || value === undefined) return "";
    const str = String(value);
    if (
      str.includes(",") ||
      str.includes('"') ||
      str.includes("\n") ||
      str.includes("\r")
    ) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  it("returns empty string for null", () => {
    expect(escapeCsvCell(null)).toBe("");
  });

  it("returns empty string for undefined", () => {
    expect(escapeCsvCell(undefined)).toBe("");
  });

  it("returns plain string for simple values", () => {
    expect(escapeCsvCell("hello")).toBe("hello");
    expect(escapeCsvCell(42)).toBe("42");
  });

  it("wraps values with commas in double quotes", () => {
    expect(escapeCsvCell("City A, City B")).toBe('"City A, City B"');
  });

  it("doubles existing double quotes and wraps in quotes", () => {
    expect(escapeCsvCell('Said "hello"')).toBe('"Said ""hello"""');
  });

  it("wraps values with newlines in double quotes", () => {
    expect(escapeCsvCell("line1\nline2")).toBe('"line1\nline2"');
  });

  it("wraps values with carriage returns in double quotes", () => {
    expect(escapeCsvCell("line1\rline2")).toBe('"line1\rline2"');
  });

  it("handles values with both commas and quotes", () => {
    expect(escapeCsvCell('"Hello", said Bob')).toBe(
      '"""Hello"", said Bob"'
    );
  });
});

// ---------------------------------------------------------------------------
// buildFilterSummary (pure function)
// ---------------------------------------------------------------------------

describe("buildFilterSummary", () => {
  it("returns 'all' when no filters provided", () => {
    expect(buildFilterSummary({})).toBe("all");
  });

  it("returns 'all' when filters have empty arrays", () => {
    expect(buildFilterSummary({ countries: [], types: [] })).toBe("all");
  });

  it("includes country names", () => {
    const result = buildFilterSummary({ countries: ["Iran"] });
    expect(result).toBe("Iran");
  });

  it("includes multiple countries up to 2", () => {
    const result = buildFilterSummary({
      countries: ["Iran", "Israel", "Yemen"],
    });
    expect(result).toBe("Iran-Israel");
  });

  it("includes event types", () => {
    const result = buildFilterSummary({ types: ["missile_strike"] });
    expect(result).toBe("missile_strike");
  });

  it("combines countries and types with hyphen", () => {
    const result = buildFilterSummary({
      countries: ["Iran"],
      types: ["drone_strike"],
    });
    expect(result).toBe("Iran-drone_strike");
  });
});
