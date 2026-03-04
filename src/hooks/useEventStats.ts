"use client";

import { useMemo } from "react";
import { useEventContext } from "@/context/EventContext";
import type { ConflictEvent } from "@/types/database";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ThreatLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface EventStats {
  total: number;
  missiles: number;
  drones: number;
  interceptions: number;
  launches: number;
  troopMovements: number;
  infrastructureHits: number;
}

export interface UseEventStatsReturn {
  stats: EventStats;
  threatLevel: ThreatLevel;
  eventsPerHour: number;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;

/**
 * Filter events to only those within the last 24 hours.
 */
function filterLast24h(events: ConflictEvent[], now: number): ConflictEvent[] {
  const cutoff = now - TWENTY_FOUR_HOURS_MS;
  return events.filter((e) => {
    const ts = new Date(e.event_timestamp).getTime();
    return ts >= cutoff;
  });
}

/**
 * Count events within the last hour for threat-level calculation.
 */
function countLastHour(events: ConflictEvent[], now: number): number {
  const cutoff = now - ONE_HOUR_MS;
  let count = 0;
  for (const e of events) {
    const ts = new Date(e.event_timestamp).getTime();
    if (ts >= cutoff) {
      count++;
    }
  }
  return count;
}

/**
 * Compute threat level from events-per-hour (rolling 1-hour window).
 *   Critical: 10+/hr
 *   High:     5-9/hr
 *   Medium:   2-4/hr
 *   Low:      0-1/hr
 */
export function computeThreatLevel(eventsPerHour: number): ThreatLevel {
  if (eventsPerHour >= 10) return "CRITICAL";
  if (eventsPerHour >= 5) return "HIGH";
  if (eventsPerHour >= 2) return "MEDIUM";
  return "LOW";
}

/**
 * Tally event stats from a filtered event list.
 */
function tallyStats(events: ConflictEvent[]): EventStats {
  let missiles = 0;
  let drones = 0;
  let interceptions = 0;
  let launches = 0;
  let troopMovements = 0;
  let infrastructureHits = 0;

  for (const e of events) {
    switch (e.event_type) {
      case "missile_strike":
        missiles++;
        break;
      case "drone_strike":
        drones++;
        break;
      case "missile_launch":
        missiles++;
        launches++;
        break;
      case "drone_launch":
        drones++;
        launches++;
        break;
      case "interception":
        interceptions++;
        break;
      case "troop_movement":
        troopMovements++;
        break;
      case "infrastructure_hit":
        infrastructureHits++;
        break;
      // military_base is static, not tallied
    }
  }

  return {
    total: events.length,
    missiles,
    drones,
    interceptions,
    launches,
    troopMovements,
    infrastructureHits,
  };
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

/**
 * Computes live rolling statistics from EventContext.
 *
 * - Stats are computed from events in the last 24 hours only.
 * - Threat level is based on a rolling 1-hour window.
 * - Memoized: only recalculates when the events array reference changes.
 */
export function useEventStats(): UseEventStatsReturn {
  const { events } = useEventContext();

  return useMemo(() => {
    const now = Date.now();

    // Filter to last 24 hours
    const recent = filterLast24h(events, now);

    // Tally stats
    const stats = tallyStats(recent);

    // Rolling 1-hour window for threat level
    const eventsPerHour = countLastHour(events, now);
    const threatLevel = computeThreatLevel(eventsPerHour);

    return { stats, threatLevel, eventsPerHour };
  }, [events]);
}
