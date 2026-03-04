"use client";

// LiveStrikeMap - Heatmap Layer
// Uses leaflet.heat for a toggleable heatmap overlay showing strike density.
// Intensity is based on event confidence_score.

import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet.heat";
import type { ConflictEvent } from "@/types/database";

// ---------------------------------------------------------------------------
// Extend Leaflet types for leaflet.heat
// ---------------------------------------------------------------------------

/* eslint-disable no-unused-vars */
declare module "leaflet" {
  function heatLayer(
    latlngs: Array<[number, number, number]>,
    options?: HeatLayerOptions
  ): HeatLayer;

  interface HeatLayerOptions {
    radius?: number;
    blur?: number;
    maxZoom?: number;
    max?: number;
    minOpacity?: number;
    gradient?: Record<number, string>;
  }

  interface HeatLayer extends L.Layer {
    setLatLngs(latlngs: Array<[number, number, number]>): this;
    addLatLng(latlng: [number, number, number]): this;
    setOptions(options: HeatLayerOptions): this;
    redraw(): this;
  }
}
/* eslint-enable no-unused-vars */

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface HeatmapLayerProps {
  events: ConflictEvent[];
  visible: boolean;
}

// ---------------------------------------------------------------------------
// Heatmap gradient: blue (low) -> green -> yellow -> red (high)
// ---------------------------------------------------------------------------

const HEATMAP_GRADIENT: Record<number, string> = {
  0.0: "transparent",
  0.2: "#1e40af", // blue
  0.4: "#22c55e", // green
  0.6: "#eab308", // yellow
  0.8: "#f97316", // orange
  1.0: "#ef4444", // red
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function HeatmapLayer({ events, visible }: HeatmapLayerProps) {
  const map = useMap();
  const heatLayerRef = useRef<L.HeatLayer | null>(null);

  // Build heat data points: [lat, lng, intensity]
  useEffect(() => {
    if (!map) return;

    // Clean up previous layer
    if (heatLayerRef.current) {
      map.removeLayer(heatLayerRef.current);
      heatLayerRef.current = null;
    }

    if (!visible) return;

    const heatPoints: Array<[number, number, number]> = events.map((event) => [
      event.latitude,
      event.longitude,
      // Intensity: confidence_score (0-1), default to 0.5
      event.confidence_score ?? 0.5,
    ]);

    const layer = L.heatLayer(heatPoints, {
      radius: 25,
      blur: 15,
      maxZoom: 10,
      max: 1.0,
      minOpacity: 0.3,
      gradient: HEATMAP_GRADIENT,
    });

    layer.addTo(map);
    heatLayerRef.current = layer;

    return () => {
      if (heatLayerRef.current) {
        map.removeLayer(heatLayerRef.current);
        heatLayerRef.current = null;
      }
    };
  }, [map, events, visible]);

  return null;
}
