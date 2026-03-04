/**
 * Data export utilities for LiveStrikeMap.
 *
 * Supports CSV and JSON export of filtered ConflictEvent data,
 * triggering a browser download for each.
 */

import type { ConflictEvent } from "@/types/database";

// ---------------------------------------------------------------------------
// CSV helpers
// ---------------------------------------------------------------------------

/** Columns included in the CSV export, in order. */
const CSV_COLUMNS = [
  "id",
  "event_timestamp",
  "event_type",
  "location_name",
  "country",
  "latitude",
  "longitude",
  "weapon_type",
  "confidence_score",
  "source_name",
  "description",
] as const;

type CsvColumn = (typeof CSV_COLUMNS)[number];

/**
 * Escape a single cell value for CSV.
 * - null / undefined become empty string
 * - values containing commas, double-quotes, or newlines are wrapped in quotes
 * - existing double-quotes are doubled (RFC 4180)
 */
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

/**
 * Convert an array of ConflictEvent objects to a CSV string.
 */
function eventsToCSV(events: ConflictEvent[]): string {
  const header = CSV_COLUMNS.join(",");

  const rows = events.map((event) =>
    CSV_COLUMNS.map((col: CsvColumn) => escapeCsvCell(event[col])).join(",")
  );

  return [header, ...rows].join("\n");
}

// ---------------------------------------------------------------------------
// Browser download trigger
// ---------------------------------------------------------------------------

/**
 * Trigger a file download in the browser using a Blob URL.
 */
function downloadBlob(
  content: string,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();

  // Clean up
  setTimeout(() => {
    URL.revokeObjectURL(url);
    try {
      document.body.removeChild(anchor);
    } catch {
      // Anchor may already be removed or not a real DOM node (e.g., in test env)
    }
  }, 100);
}

// ---------------------------------------------------------------------------
// Filename builder
// ---------------------------------------------------------------------------

/**
 * Build a formatted filename.
 * Pattern: livestrikemap-export-{YYYY-MM-DD}-{filterSummary}.{ext}
 */
function buildFilename(baseName: string, ext: "csv" | "json"): string {
  const date = new Date().toISOString().slice(0, 10);
  const safeName = baseName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const suffix = safeName || "all";
  return `livestrikemap-export-${date}-${suffix}.${ext}`;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Export filtered events as a CSV file download.
 *
 * @param events  - Array of ConflictEvent objects to export.
 * @param filename - Short label used in the generated filename
 *                   (e.g. "iran-missile_strike").
 */
export function exportToCSV(events: ConflictEvent[], filename: string): void {
  if (events.length === 0) return;

  const csv = eventsToCSV(events);
  const fullFilename = buildFilename(filename, "csv");
  downloadBlob(csv, fullFilename, "text/csv;charset=utf-8;");
}

/**
 * Export filtered events as a pretty-printed JSON file download.
 *
 * @param events  - Array of ConflictEvent objects to export.
 * @param filename - Short label used in the generated filename.
 */
export function exportToJSON(events: ConflictEvent[], filename: string): void {
  if (events.length === 0) return;

  const json = JSON.stringify(events, null, 2);
  const fullFilename = buildFilename(filename, "json");
  downloadBlob(json, fullFilename, "application/json;charset=utf-8;");
}

/**
 * Build a human-readable filter summary string for filenames.
 *
 * @param filters - Partial filter descriptor with optional keys.
 * @returns A hyphen-separated summary string (e.g. "iran-missile_strike").
 */
export function buildFilterSummary(filters: {
  countries?: string[];
  types?: string[];
}): string {
  const parts: string[] = [];

  if (filters.countries && filters.countries.length > 0) {
    parts.push(filters.countries.slice(0, 2).join("-"));
  }
  if (filters.types && filters.types.length > 0) {
    parts.push(filters.types.slice(0, 2).join("-"));
  }

  return parts.join("-") || "all";
}
