// LiveStrikeMap - Shared event type constants.
// SSR-safe: NO Leaflet dependency. These are used by both map markers (client-only)
// and feed/filter components (SSR-rendered).

import type { EventType } from "@/types/database";

// ---------------------------------------------------------------------------
// Color mapping (matches DISCOVERY.md D32)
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

// ---------------------------------------------------------------------------
// Human-readable labels
// ---------------------------------------------------------------------------

/**
 * Returns a human-readable label for the event type (for tooltips / accessibility).
 */
export function getEventTypeLabel(eventType: EventType): string {
  const labels: Record<EventType, string> = {
    missile_strike: "Missile Strike",
    drone_strike: "Drone Strike",
    missile_launch: "Missile Launch",
    drone_launch: "Drone Launch",
    interception: "Interception",
    military_base: "Military Base",
    troop_movement: "Troop Movement",
    infrastructure_hit: "Infrastructure Hit",
  };
  return labels[eventType];
}
