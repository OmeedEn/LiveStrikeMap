"use client";

import { memo, useCallback, useMemo, useRef, useEffect, useState } from "react";
import { Marker, Tooltip } from "react-leaflet";
import type { ConflictEvent } from "@/types/database";
import { createEventIcon, getEventTypeLabel } from "./MarkerIcons";
import EventPopup from "../EventPopup";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/**
 * During timeline replay, events whose timestamp is within this window
 * (in timeline-ms) of the current replay time are considered "new" and
 * receive a pop-in entrance animation.
 */
const REPLAY_NEW_WINDOW_MS = 5 * 60 * 1000; // 5 minutes of timeline time

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface EventMarkerProps {
  event: ConflictEvent;
  isSelected: boolean;
  onClick: (_id: string) => void;
  /**
   * Current replay cursor time (epoch ms). When provided, the marker uses
   * time-proximity detection for the pop-in animation instead of
   * mount-only detection.
   */
  replayCurrentTime?: number;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

const EventMarker = memo(function EventMarker({
  event,
  isSelected,
  onClick,
  replayCurrentTime,
}: EventMarkerProps) {
  const markerRef = useRef<L.Marker>(null);

  // Track whether this is a "new" marker (just appeared) for entrance animation.
  // In normal (live) mode: mount-based detection (isNew starts true, clears after 500ms).
  // In replay mode: time-proximity detection -- event is "new" if its timestamp
  // is within the REPLAY_NEW_WINDOW_MS window behind the current replay cursor.
  const [mountIsNew, setMountIsNew] = useState(true);

  useEffect(() => {
    // Remove entrance animation class after it plays (400ms duration)
    const timer = setTimeout(() => setMountIsNew(false), 500);
    return () => clearTimeout(timer);
  }, []);

  const eventEpoch = useMemo(
    () => new Date(event.event_timestamp).getTime(),
    [event.event_timestamp]
  );

  const isNew = useMemo(() => {
    if (replayCurrentTime != null) {
      const delta = replayCurrentTime - eventEpoch;
      return delta >= 0 && delta < REPLAY_NEW_WINDOW_MS;
    }
    return mountIsNew;
  }, [replayCurrentTime, eventEpoch, mountIsNew]);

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
});

export default EventMarker;
