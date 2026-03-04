"use client";

import type { EventType } from "@/types/database";
import { EVENT_TYPE_COLORS } from "@/components/map/markers/MarkerIcons";

interface EventTypeIconProps {
  eventType: EventType;
  /** Icon diameter in pixels. Defaults to 16. */
  size?: number;
  className?: string;
}

/**
 * Small inline colored icon representing an event type.
 * Renders a filled circle with a subtle inner highlight, color-coded to match
 * the marker color scheme from MarkerIcons.
 */
export default function EventTypeIcon({
  eventType,
  size = 16,
  className = "",
}: EventTypeIconProps) {
  const color = EVENT_TYPE_COLORS[eventType];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* Outer glow ring */}
      <circle cx="8" cy="8" r="7" fill={color} opacity={0.2} />
      {/* Main filled circle */}
      <circle cx="8" cy="8" r="5" fill={color} opacity={0.9} />
      {/* Inner highlight */}
      <circle cx="7" cy="7" r="2" fill="white" opacity={0.25} />
    </svg>
  );
}
