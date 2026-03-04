"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, ZoomControl, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { ConflictEvent } from "@/types/database";
import { EventMarker } from "./markers";
import "./markers/MarkerStyles.css";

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
// Props
// ---------------------------------------------------------------------------

interface TacticalMapProps {
  events: ConflictEvent[];
  selectedEvent: string | null;
  onEventSelect: (_id: string) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function TacticalMap({
  events,
  selectedEvent,
  onEventSelect,
}: TacticalMapProps) {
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

        {/* Event markers */}
        {events.map((event) => (
          <EventMarker
            key={event.id}
            event={event}
            isSelected={selectedEvent === event.id}
            onClick={onEventSelect}
          />
        ))}
      </MapContainer>
    </>
  );
}
