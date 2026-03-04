// LiveStrikeMap - Analytics data aggregation queries
// Computes chart-ready data from mock events (or Supabase when configured).

import { MOCK_EVENTS } from "@/lib/mock-data";
import type { ConflictEvent, EventType } from "@/types/database";

// ---------------------------------------------------------------------------
// Types for chart data
// ---------------------------------------------------------------------------

export interface TimelinePoint {
  label: string;
  count: number;
  timestamp: number;
}

export interface RegionalDataPoint {
  country: string;
  location: string;
  count: number;
}

export interface EventTypeDataPoint {
  type: EventType;
  label: string;
  count: number;
  color: string;
}

export interface WeaponDataPoint {
  weapon: string;
  count: number;
}

export interface SourceDataPoint {
  source: string;
  count: number;
  avgConfidence: number;
}

export type TimeRange = "24h" | "7d" | "30d" | "all";

// ---------------------------------------------------------------------------
// Color mapping for event types (tactical/D32 palette)
// ---------------------------------------------------------------------------

export const EVENT_TYPE_COLORS: Record<EventType, string> = {
  missile_strike: "#ef4444",
  drone_strike: "#f97316",
  missile_launch: "#eab308",
  drone_launch: "#3b82f6",
  interception: "#22c55e",
  military_base: "#6b7280",
  troop_movement: "#a855f7",
  infrastructure_hit: "#06b6d4",
};

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  missile_strike: "Missile Strike",
  drone_strike: "Drone Strike",
  missile_launch: "Missile Launch",
  drone_launch: "Drone Launch",
  interception: "Interception",
  military_base: "Military Base",
  troop_movement: "Troop Movement",
  infrastructure_hit: "Infrastructure Hit",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function filterByRange(
  events: ConflictEvent[],
  range: TimeRange,
): ConflictEvent[] {
  if (range === "all") return events;

  const now = Date.now();
  const rangeMs: Record<string, number> = {
    "24h": 24 * 60 * 60 * 1000,
    "7d": 7 * 24 * 60 * 60 * 1000,
    "30d": 30 * 24 * 60 * 60 * 1000,
  };

  const cutoff = now - rangeMs[range];
  return events.filter(
    (e) => new Date(e.event_timestamp).getTime() >= cutoff,
  );
}

// ---------------------------------------------------------------------------
// Timeline data (event frequency over time)
// ---------------------------------------------------------------------------

export function getTimelineData(range: TimeRange = "7d"): TimelinePoint[] {
  const events = filterByRange(MOCK_EVENTS, range);

  // Determine bucket size and format
  let bucketMs: number;
  let formatLabel: (date: Date) => string;

  if (range === "24h") {
    // Hourly buckets
    bucketMs = 60 * 60 * 1000;
    formatLabel = (d: Date) =>
      d.toLocaleTimeString("en-US", { hour: "2-digit", hour12: false });
  } else if (range === "7d") {
    // 6-hour buckets
    bucketMs = 6 * 60 * 60 * 1000;
    formatLabel = (d: Date) =>
      `${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })} ${d.getHours()}:00`;
  } else {
    // Daily buckets for 30d and all
    bucketMs = 24 * 60 * 60 * 1000;
    formatLabel = (d: Date) =>
      d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  // Build buckets map
  const buckets = new Map<number, number>();

  for (const event of events) {
    const ts = new Date(event.event_timestamp).getTime();
    const bucketKey = Math.floor(ts / bucketMs) * bucketMs;
    buckets.set(bucketKey, (buckets.get(bucketKey) || 0) + 1);
  }

  // Fill gaps and sort
  if (buckets.size > 0) {
    const minBucket = Math.min(...buckets.keys());
    const maxBucket = Math.max(...buckets.keys());
    for (let b = minBucket; b <= maxBucket; b += bucketMs) {
      if (!buckets.has(b)) {
        buckets.set(b, 0);
      }
    }
  }

  const sorted = Array.from(buckets.entries()).sort(([a], [b]) => a - b);

  return sorted.map(([timestamp, count]) => ({
    label: formatLabel(new Date(timestamp)),
    count,
    timestamp,
  }));
}

// ---------------------------------------------------------------------------
// Regional breakdown (events per country and location)
// ---------------------------------------------------------------------------

export function getRegionalData(range: TimeRange = "7d"): RegionalDataPoint[] {
  const events = filterByRange(MOCK_EVENTS, range);

  const countMap = new Map<string, { country: string; count: number }>();

  for (const event of events) {
    const key = `${event.country}|${event.location_name}`;
    const existing = countMap.get(key);
    if (existing) {
      existing.count++;
    } else {
      countMap.set(key, { country: event.country, count: 1 });
    }
  }

  return Array.from(countMap.entries())
    .map(([key, data]) => ({
      country: data.country,
      location: key.split("|")[1],
      count: data.count,
    }))
    .sort((a, b) => b.count - a.count);
}

// ---------------------------------------------------------------------------
// Event type distribution
// ---------------------------------------------------------------------------

export function getEventTypeData(
  range: TimeRange = "7d",
): EventTypeDataPoint[] {
  const events = filterByRange(MOCK_EVENTS, range);

  const countMap = new Map<EventType, number>();

  for (const event of events) {
    countMap.set(event.event_type, (countMap.get(event.event_type) || 0) + 1);
  }

  return Array.from(countMap.entries())
    .map(([type, count]) => ({
      type,
      label: EVENT_TYPE_LABELS[type],
      count,
      color: EVENT_TYPE_COLORS[type],
    }))
    .sort((a, b) => b.count - a.count);
}

// ---------------------------------------------------------------------------
// Weapon breakdown
// ---------------------------------------------------------------------------

export function getWeaponData(range: TimeRange = "7d"): WeaponDataPoint[] {
  const events = filterByRange(MOCK_EVENTS, range);

  const countMap = new Map<string, number>();

  for (const event of events) {
    const weapon = event.weapon_type || "Unknown";
    countMap.set(weapon, (countMap.get(weapon) || 0) + 1);
  }

  return Array.from(countMap.entries())
    .map(([weapon, count]) => ({ weapon, count }))
    .sort((a, b) => b.count - a.count);
}

// ---------------------------------------------------------------------------
// Source reliability
// ---------------------------------------------------------------------------

export function getSourceData(range: TimeRange = "7d"): SourceDataPoint[] {
  const events = filterByRange(MOCK_EVENTS, range);

  const sourceMap = new Map<
    string,
    { count: number; totalConfidence: number }
  >();

  for (const event of events) {
    const source = event.source_name;
    const existing = sourceMap.get(source);
    if (existing) {
      existing.count++;
      existing.totalConfidence += event.confidence_score;
    } else {
      sourceMap.set(source, {
        count: 1,
        totalConfidence: event.confidence_score,
      });
    }
  }

  return Array.from(sourceMap.entries())
    .map(([source, data]) => ({
      source,
      count: data.count,
      avgConfidence: Math.round((data.totalConfidence / data.count) * 100) / 100,
    }))
    .sort((a, b) => b.count - a.count);
}
