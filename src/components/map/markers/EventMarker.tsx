"use client";

import { useCallback, useMemo, useRef, useEffect, useState } from "react";
import { Marker, Tooltip } from "react-leaflet";
import type { ConflictEvent } from "@/types/database";
import { createEventIcon, getEventTypeLabel } from "./MarkerIcons";
import EventPopup from "../EventPopup";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface EventMarkerProps {
  event: ConflictEvent;
  isSelected: boolean;
  onClick: (_id: string) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function EventMarker({
  event,
  isSelected,
  onClick,
}: EventMarkerProps) {
  const markerRef = useRef<L.Marker>(null);

  // Track whether this is a "new" marker (just appeared) for entrance animation
  const [isNew, setIsNew] = useState(true);

  useEffect(() => {
    // Remove entrance animation class after it plays (400ms duration)
    const timer = setTimeout(() => setIsNew(false), 500);
    return () => clearTimeout(timer);
  }, []);

  // Memoize icon creation to avoid rebuilding on every render
  const icon = useMemo(
    () =>
      createEventIcon({
        eventType: event.event_type,
        isSelected,
        isNew,
      }),
    [event.event_type, isSelected, isNew]
  );

  const handleClick = useCallback(() => {
    onClick(event.id);
  }, [onClick, event.id]);

  // Format timestamp for tooltip
  const timeLabel = useMemo(() => {
    const date = new Date(event.event_timestamp);
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }, [event.event_timestamp]);

  return (
    <Marker
      ref={markerRef}
      position={[event.latitude, event.longitude]}
      icon={icon}
      eventHandlers={{ click: handleClick }}
      zIndexOffset={isSelected ? 1000 : 0}
    >
      <Tooltip
        direction="top"
        offset={[0, -14]}
        className="lsm-tooltip"
        opacity={0.95}
      >
        <div style={{ fontSize: "11px", lineHeight: "1.4", maxWidth: "220px" }}>
          <strong style={{ color: "#e2e8f0" }}>
            {getEventTypeLabel(event.event_type)}
          </strong>
          <br />
          <span style={{ color: "#94a3b8" }}>
            {event.location_name}, {event.country}
          </span>
          <br />
          <span style={{ color: "#64748b", fontSize: "10px" }}>
            {timeLabel}
          </span>
        </div>
      </Tooltip>

      {/* Tactical popup with full event details (opens on click) */}
      <EventPopup event={event} />
    </Marker>
  );
}
