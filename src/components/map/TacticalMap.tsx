"use client";

import { useEffect, useMemo, useRef } from "react";
import { MapContainer, TileLayer, ZoomControl, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { ConflictEvent } from "@/types/database";
import ClusterLayer from "./ClusterLayer";
import FlightPath from "./FlightPath";
import HeatmapLayer from "./HeatmapLayer";
import { parsePointWKT } from "@/utils/trajectory";
import "./markers/MarkerStyles.css";

// ---------------------------------------------------------------------------
// MapRegistrar - exposes the Leaflet map instance to external consumers
// ---------------------------------------------------------------------------

function MapRegistrar({
  onRegister,
}: {
  onRegister: ((_map: L.Map | null) => void) | undefined;
}) {
  const map = useMap();

  useEffect(() => {
    if (onRegister) {
      onRegister(map);
    }
    return () => {
      if (onRegister) {
        onRegister(null);
      }
    };
  }, [map, onRegister]);

  return null;
}

// ---------------------------------------------------------------------------
// MapFlyTo - reacts to selectedEvent changes and flies the map there
// ---------------------------------------------------------------------------

function MapFlyTo({
  events,
  selectedEvent,
}: {
  events: ConflictEvent[];
  selectedEvent: string | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!selectedEvent) return;

    const event = events.find((e) => e.id === selectedEvent);
    if (!event) return;

    map.flyTo([event.latitude, event.longitude], 12, { duration: 1 });
  }, [map, selectedEvent, events]);

  return null;
}

// ---------------------------------------------------------------------------
// Leaflet dark-theme style overrides (injected via useEffect on mount)
// ---------------------------------------------------------------------------

const LEAFLET_DARK_STYLES = `
  /* Zoom control buttons */
  .leaflet-control-zoom a {
    background-color: #1a1f2e !important;
    color: #22c55e !important;
    border: 1px solid rgba(34, 197, 94, 0.3) !important;
    width: 32px !important;
    height: 32px !important;
    line-height: 30px !important;
    font-size: 16px !important;
    transition: all 0.2s ease !important;
  }

  .leaflet-control-zoom a:hover {
    background-color: #252b3d !important;
    border-color: rgba(34, 197, 94, 0.6) !important;
    color: #4ade80 !important;
    box-shadow: 0 0 8px rgba(34, 197, 94, 0.2) !important;
  }

  .leaflet-control-zoom {
    border: none !important;
    border-radius: 6px !important;
    overflow: hidden;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4) !important;
  }

  .leaflet-control-zoom a + a {
    border-top: 1px solid rgba(34, 197, 94, 0.15) !important;
  }

  /* Attribution bar */
  .leaflet-control-attribution {
    background-color: rgba(10, 14, 26, 0.75) !important;
    color: #64748b !important;
    font-size: 9px !important;
    padding: 2px 6px !important;
    backdrop-filter: blur(4px);
  }

  .leaflet-control-attribution a {
    color: #22c55e !important;
    text-decoration: none !important;
  }

  .leaflet-control-attribution a:hover {
    text-decoration: underline !important;
  }

  /* Popup styles */
  .leaflet-popup-content-wrapper {
    background-color: #1a1f2e !important;
    color: #e2e8f0 !important;
    border: 1px solid rgba(34, 197, 94, 0.3) !important;
    border-radius: 8px !important;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5), 0 0 15px rgba(34, 197, 94, 0.1) !important;
  }

  .leaflet-popup-tip {
    background-color: #1a1f2e !important;
    border: 1px solid rgba(34, 197, 94, 0.3) !important;
    box-shadow: none !important;
  }

  .leaflet-popup-close-button {
    color: #64748b !important;
  }

  .leaflet-popup-close-button:hover {
    color: #ef4444 !important;
  }

  .leaflet-popup-content {
    margin: 10px 12px !important;
  }

  .tactical-popup .leaflet-popup-content-wrapper {
    background-color: #0f1729 !important;
    border: 1px solid rgba(34, 197, 94, 0.35) !important;
    padding: 0 !important;
  }

  .tactical-popup .leaflet-popup-tip {
    background-color: #0f1729 !important;
    border: 1px solid rgba(34, 197, 94, 0.35) !important;
  }

  .tactical-popup .leaflet-popup-close-button {
    color: #475569 !important;
    font-size: 18px !important;
    width: 24px !important;
    height: 24px !important;
    line-height: 24px !important;
    top: 4px !important;
    right: 4px !important;
    z-index: 10;
  }

  .tactical-popup .leaflet-popup-close-button:hover {
    color: #ef4444 !important;
  }

  /* Map container background */
  .leaflet-container {
    background-color: #0a0e1a !important;
    font-family: inherit !important;
  }

  /* Tile loading placeholder */
  .leaflet-tile {
    filter: brightness(0.95);
  }

  /* Scale control */
  .leaflet-control-scale-line {
    background-color: rgba(10, 14, 26, 0.75) !important;
    color: #64748b !important;
    border-color: rgba(34, 197, 94, 0.3) !important;
    font-size: 9px !important;
    backdrop-filter: blur(4px);
  }
`;

// ---------------------------------------------------------------------------
// Style injector - injects once on mount, cleans up on unmount
// ---------------------------------------------------------------------------

function StyleInjector() {
  useEffect(() => {
    const id = "leaflet-tactical-dark-styles";
    if (document.getElementById(id)) return;

    const style = document.createElement("style");
    style.id = id;
    style.textContent = LEAFLET_DARK_STYLES;
    document.head.appendChild(style);

    return () => {
      const existing = document.getElementById(id);
      if (existing) existing.remove();
    };
  }, []);

  return null;
}

// ---------------------------------------------------------------------------
// InvalidateSize helper - ensures the map renders properly in dynamic layouts
// ---------------------------------------------------------------------------

function InvalidateSize() {
  const map = useMap();

  useEffect(() => {
    // Small delay to let parent container finish layout
    const timeout = setTimeout(() => {
      map.invalidateSize();
    }, 100);

    return () => clearTimeout(timeout);
  }, [map]);

  return null;
}

// ---------------------------------------------------------------------------
// ReplayAutoPan - gently pans the map to follow the latest event during replay
// ---------------------------------------------------------------------------

function ReplayAutoPan({
  events,
  isReplayMode,
  replayCurrentTime,
}: {
  events: ConflictEvent[];
  isReplayMode: boolean;
  replayCurrentTime: number | undefined;
}) {
  const map = useMap();
  const prevCountRef = useRef(events.length);

  useEffect(() => {
    if (!isReplayMode || replayCurrentTime == null) {
      prevCountRef.current = events.length;
      return;
    }

    // Only pan when new events appear (event count increased)
    if (events.length > prevCountRef.current && events.length > 0) {
      // Find the most recent event (last one added during replay)
      const newest = events.reduce((latest, e) => {
        const eTime = new Date(e.event_timestamp).getTime();
        const latestTime = new Date(latest.event_timestamp).getTime();
        return eTime > latestTime ? e : latest;
      }, events[0]);

      const pos: [number, number] = [newest.latitude, newest.longitude];

      // Only pan if the event is outside the current viewport
      if (!map.getBounds().contains(pos)) {
        map.panTo(pos, { animate: true, duration: 0.8 });
      }
    }

    prevCountRef.current = events.length;
  }, [events, isReplayMode, replayCurrentTime, map]);

  return null;
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface TacticalMapProps {
  events: ConflictEvent[];
  selectedEvent: string | null;
  onEventSelect: (_id: string) => void;
  heatmapVisible?: boolean;
  /** Callback to expose the Leaflet map instance for external navigation. */
  onMapReady?: (_map: L.Map | null) => void;
  /** Whether the timeline is in replay mode. */
  isReplayMode?: boolean;
  /** Current replay cursor time (epoch ms). */
  replayCurrentTime?: number;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function TacticalMap({
  events,
  selectedEvent,
  onEventSelect,
  heatmapVisible = false,
  onMapReady,
  isReplayMode = false,
  replayCurrentTime,
}: TacticalMapProps) {
  // Extract events that have valid launch_location data for flight path rendering.
  // Each event's launch_location is stored as EWKT: "SRID=4326;POINT(lng lat)"
  const flightPathEvents = useMemo(() => {
    return events
      .filter((e) => e.launch_location != null)
      .map((e) => {
        const launchCoords = parsePointWKT(e.launch_location!);
        if (!launchCoords) return null;

        // Determine path type from event_type
        const pathType: "missile" | "drone" =
          e.event_type === "drone_strike" || e.event_type === "drone_launch"
            ? "drone"
            : "missile";

        return {
          id: e.id,
          from: launchCoords as [number, number],
          to: [e.latitude, e.longitude] as [number, number],
          type: pathType,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [events]);

  return (
    <>
      <StyleInjector />

      <MapContainer
        center={[29.5, 47.5]}
        zoom={5}
        zoomControl={false}
        className="h-full w-full"
        attributionControl={true}
        minZoom={3}
        maxZoom={18}
      >
        {/* CartoDB Dark Matter basemap */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />

        {/* Custom-positioned zoom control */}
        <ZoomControl position="bottomleft" />

        {/* Ensure proper sizing in dynamic layouts */}
        <InvalidateSize />

        {/* Expose map instance for external navigation */}
        <MapRegistrar onRegister={onMapReady} />

        {/* Fly to selected event when selection changes */}
        <MapFlyTo events={events} selectedEvent={selectedEvent} />

        {/* Flight path arcs (launch to impact) */}
        {flightPathEvents.map((fp) => (
          <FlightPath
            key={`fp-${fp.id}`}
            from={fp.from}
            to={fp.to}
            type={fp.type}
            animated={true}
          />
        ))}

        {/* Clustered event markers (Supercluster) */}
        <ClusterLayer
          events={events}
          selectedEvent={selectedEvent}
          onEventSelect={onEventSelect}
          replayCurrentTime={isReplayMode ? replayCurrentTime : undefined}
        />

        {/* Auto-pan to follow newest events during replay */}
        <ReplayAutoPan
          events={events}
          isReplayMode={isReplayMode}
          replayCurrentTime={replayCurrentTime}
        />

        {/* Heatmap overlay (toggled via BottomBar) */}
        <HeatmapLayer events={events} visible={heatmapVisible} />
      </MapContainer>
    </>
  );
}
