// LiveStrikeMap - Custom DivIcon factories for each event type.
// Each icon is an HTML div with inline SVG, color-coded per event type.
// Uses L.DivIcon so we can embed CSS animations directly.

import L from "leaflet";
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
// SVG shape generators (viewBox 0 0 24 24, stroke-based for clarity at all zooms)
// ---------------------------------------------------------------------------

/** Explosion / starburst shape for missile_strike */
function svgMissileStrike(color: string, size: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="5" fill="${color}" opacity="0.3"/>
    <path d="M12 2L14 8L20 6L16 11L22 12L16 13L20 18L14 16L12 22L10 16L4 18L8 13L2 12L8 11L4 6L10 8Z"
          fill="${color}" stroke="${color}" stroke-width="0.5" stroke-linejoin="round"/>
  </svg>`;
}

/** Diamond shape for drone_strike */
function svgDroneStrike(color: string, size: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none">
    <path d="M12 2L22 12L12 22L2 12Z" fill="${color}" stroke="${color}" stroke-width="1" opacity="0.85"/>
    <circle cx="12" cy="12" r="3" fill="#0a0e1a" opacity="0.6"/>
  </svg>`;
}

/** Triangle pointing up for missile_launch */
function svgMissileLaunch(color: string, size: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none">
    <path d="M12 2L22 20H2Z" fill="${color}" stroke="${color}" stroke-width="1" stroke-linejoin="round" opacity="0.85"/>
    <path d="M12 8L16 17H8Z" fill="#0a0e1a" opacity="0.4"/>
  </svg>`;
}

/** Diamond outline for drone_launch */
function svgDroneLaunch(color: string, size: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none">
    <path d="M12 3L21 12L12 21L3 12Z" fill="none" stroke="${color}" stroke-width="2.5"/>
    <circle cx="12" cy="12" r="3" fill="${color}" opacity="0.7"/>
  </svg>`;
}

/** Shield / checkmark for interception */
function svgInterception(color: string, size: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none">
    <path d="M12 2L20 6V12C20 16.4 16.5 20.5 12 22C7.5 20.5 4 16.4 4 12V6L12 2Z"
          fill="${color}" opacity="0.25" stroke="${color}" stroke-width="1.5"/>
    <path d="M9 12L11 14L15 10" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

/** Square for military_base */
function svgMilitaryBase(color: string, size: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none">
    <rect x="4" y="4" width="16" height="16" rx="2" fill="${color}" opacity="0.3" stroke="${color}" stroke-width="1.5"/>
    <rect x="8" y="8" width="8" height="8" rx="1" fill="${color}" opacity="0.7"/>
  </svg>`;
}

/** Arrow pointing right for troop_movement */
function svgTroopMovement(color: string, size: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none">
    <path d="M4 12H18M18 12L12 6M18 12L12 18" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="12" cy="12" r="10" fill="${color}" opacity="0.15" stroke="${color}" stroke-width="1"/>
  </svg>`;
}

/** Hexagon for infrastructure_hit */
function svgInfrastructureHit(color: string, size: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none">
    <path d="M12 2L21 7V17L12 22L3 17V7Z" fill="${color}" opacity="0.3" stroke="${color}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M12 7L17 10V16L12 19L7 16V10Z" fill="${color}" opacity="0.6"/>
  </svg>`;
}

// ---------------------------------------------------------------------------
// SVG dispatch
// ---------------------------------------------------------------------------

const SVG_GENERATORS: Record<
  EventType,
  (_color: string, _size: number) => string
> = {
  missile_strike: svgMissileStrike,
  drone_strike: svgDroneStrike,
  missile_launch: svgMissileLaunch,
  drone_launch: svgDroneLaunch,
  interception: svgInterception,
  military_base: svgMilitaryBase,
  troop_movement: svgTroopMovement,
  infrastructure_hit: svgInfrastructureHit,
};

// ---------------------------------------------------------------------------
// DivIcon factory
// ---------------------------------------------------------------------------

export interface MarkerIconOptions {
  eventType: EventType;
  isSelected?: boolean;
  isNew?: boolean;
}

/**
 * Creates a Leaflet DivIcon for the given event type.
 *
 * @param options.eventType  - One of the 8 ConflictEvent event types
 * @param options.isSelected - Whether this marker is the currently selected event
 * @param options.isNew      - Whether to apply the entrance animation
 */
export function createEventIcon(options: MarkerIconOptions): L.DivIcon {
  const { eventType, isSelected = false, isNew = false } = options;
  const color = EVENT_TYPE_COLORS[eventType];
  const size = isSelected ? 32 : 24;
  const svgHtml = SVG_GENERATORS[eventType](color, size);

  // Build CSS class list
  const classes = [
    "lsm-marker",
    `lsm-marker--${eventType}`,
    isSelected ? "lsm-marker--selected" : "",
    isNew ? "lsm-marker-enter" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const html = `<div class="${classes}" style="width:${size}px;height:${size}px;">${svgHtml}</div>`;

  return L.divIcon({
    html,
    className: "lsm-marker-icon",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2)],
  });
}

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
