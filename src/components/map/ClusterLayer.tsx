"use client";

// LiveStrikeMap - Cluster Layer
// Uses Supercluster to cluster markers at low zoom levels.
// At zoom < 8, markers cluster into tactical circles showing event count.
// At higher zoom, individual EventMarker components render.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Marker, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import type { BBox } from "geojson";
import type { ConflictEvent } from "@/types/database";
import { useEventClusters, type ClusterOrPoint } from "@/hooks/useSupercluster";
import { EventMarker } from "./markers";

// ---------------------------------------------------------------------------
// Cluster icon factory
// ---------------------------------------------------------------------------

function isCluster(feature: ClusterOrPoint): feature is ClusterOrPoint & {
  properties: { cluster: true; cluster_id: number; point_count: number };
} {
  return "cluster" in feature.properties && feature.properties.cluster === true;
}

/**
 * Create a DivIcon for a cluster marker.
 * Size scales with point count: small (< 10), medium (< 50), large (50+).
 */
function createClusterIcon(count: number): L.DivIcon {
  let size: number;
  let fontSize: string;

  if (count < 10) {
    size = 36;
    fontSize = "12px";
  } else if (count < 50) {
    size = 44;
    fontSize = "13px";
  } else {
    size = 52;
    fontSize = "14px";
  }

  const html = `
    <div class="lsm-cluster" style="
      width: ${size}px;
      height: ${size}px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(26, 31, 46, 0.95) 0%, rgba(10, 14, 26, 0.95) 100%);
      border: 2px solid rgba(34, 197, 94, 0.6);
      box-shadow: 0 0 12px rgba(34, 197, 94, 0.2), 0 2px 8px rgba(0, 0, 0, 0.4);
      color: #22c55e;
      font-family: 'JetBrains Mono', monospace;
      font-size: ${fontSize};
      font-weight: 700;
      letter-spacing: 0.5px;
      cursor: pointer;
      transition: transform 0.2s ease, box-shadow 0.2s ease;
    ">
      <span>${count}</span>
    </div>
  `;

  return L.divIcon({
    html,
    className: "lsm-cluster-icon",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface ClusterLayerProps {
  events: ConflictEvent[];
  selectedEvent: string | null;
  onEventSelect: (_id: string) => void;
  /** Current replay cursor time (epoch ms) -- forwarded to EventMarker for pop-in animation. */
  replayCurrentTime?: number;
}

// ---------------------------------------------------------------------------
// Map bounds tracker (inner component using map hooks)
// ---------------------------------------------------------------------------

function MapBoundsTracker({
  onBoundsChange,
}: {
  onBoundsChange: (_bounds: BBox, _zoom: number) => void;
}) {
  const map = useMap();

  // Update bounds on map events
  useMapEvents({
    moveend: () => {
      const b = map.getBounds();
      const bbox: BBox = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
      onBoundsChange(bbox, map.getZoom());
    },
    zoomend: () => {
      const b = map.getBounds();
      const bbox: BBox = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
      onBoundsChange(bbox, map.getZoom());
    },
  });

  // Initial bounds capture
  useEffect(() => {
    const b = map.getBounds();
    const bbox: BBox = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
    onBoundsChange(bbox, map.getZoom());
  }, [map, onBoundsChange]);

  return null;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function ClusterLayer({
  events,
  selectedEvent,
  onEventSelect,
  replayCurrentTime,
}: ClusterLayerProps) {
  const [bounds, setBounds] = useState<BBox | null>(null);
  const [zoom, setZoom] = useState(5);

  const handleBoundsChange = useCallback((newBounds: BBox, newZoom: number) => {
    setBounds(newBounds);
    setZoom(newZoom);
  }, []);

  const { clusters, getClusterExpansionZoom } = useEventClusters({
    events,
    bounds,
    zoom,
    radius: 60,
    maxZoom: 16,
  });

  // Memoize cluster icons to avoid re-creating on every render
  const clusterIcons = useMemo(() => {
    const icons = new Map<number, L.DivIcon>();
    for (const feature of clusters) {
      if (isCluster(feature)) {
        const count = feature.properties.point_count;
        if (!icons.has(count)) {
          icons.set(count, createClusterIcon(count));
        }
      }
    }
    return icons;
  }, [clusters]);

  return (
    <>
      <MapBoundsTracker onBoundsChange={handleBoundsChange} />

      {clusters.map((feature) => {
        const [lng, lat] = feature.geometry.coordinates;

        if (isCluster(feature)) {
          const { cluster_id, point_count } = feature.properties;
          const icon =
            clusterIcons.get(point_count) ?? createClusterIcon(point_count);

          return (
            <ClusterMarker
              key={`cluster-${cluster_id}`}
              lat={lat}
              lng={lng}
              icon={icon}
              clusterId={cluster_id}
              getExpansionZoom={getClusterExpansionZoom}
            />
          );
        }

        // Individual point — render EventMarker
        const event = feature.properties.event;
        return (
          <EventMarker
            key={event.id}
            event={event}
            isSelected={selectedEvent === event.id}
            onClick={onEventSelect}
            replayCurrentTime={replayCurrentTime}
          />
        );
      })}
    </>
  );
}

// ---------------------------------------------------------------------------
// Cluster Marker (separate component to use useMap hook)
// ---------------------------------------------------------------------------

function ClusterMarker({
  lat,
  lng,
  icon,
  clusterId,
  getExpansionZoom,
}: {
  lat: number;
  lng: number;
  icon: L.DivIcon;
  clusterId: number;
  getExpansionZoom: (_id: number) => number;
}) {
  const map = useMap();

  const handleClick = useCallback(() => {
    const expansionZoom = Math.min(getExpansionZoom(clusterId), 18);
    map.flyTo([lat, lng], expansionZoom, {
      duration: 0.5,
    });
  }, [map, lat, lng, clusterId, getExpansionZoom]);

  return (
    <Marker
      position={[lat, lng]}
      icon={icon}
      eventHandlers={{ click: handleClick }}
    />
  );
}
