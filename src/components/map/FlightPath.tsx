"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CircleMarker, Polyline, useMap } from "react-leaflet";
import { calculateArcPoints } from "@/utils/trajectory";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface FlightPathProps {
  /** Launch coordinates [lat, lng] */
  from: [number, number];
  /** Impact coordinates [lat, lng] */
  to: [number, number];
  /** Determines line style: missile = solid red, drone = dashed orange */
  type: "missile" | "drone";
  /** Whether to show the animated dot traveling along the path */
  animated?: boolean;
}

// ---------------------------------------------------------------------------
// Style constants
// ---------------------------------------------------------------------------

const STYLES = {
  missile: {
    color: "#ef4444",
    weight: 2,
    opacity: 0.6,
    dashArray: undefined as string | undefined,
    dotColor: "#ef4444",
  },
  drone: {
    color: "#f97316",
    weight: 2,
    opacity: 0.5,
    dashArray: "8 6",
    dotColor: "#f97316",
  },
} as const;

// ---------------------------------------------------------------------------
// Animated dot sub-component
// ---------------------------------------------------------------------------

function AnimatedDot({
  points,
  color,
}: {
  points: [number, number][];
  color: string;
}) {
  const [index, setIndex] = useState(0);
  const animRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const map = useMap();

  useEffect(() => {
    if (points.length < 2) return;

    // Animation speed: traverse all points in ~3 seconds
    const intervalMs = Math.max(3000 / points.length, 30);

    animRef.current = setInterval(() => {
      setIndex((prev) => {
        const next = prev + 1;
        if (next >= points.length) return 0; // loop
        return next;
      });
    }, intervalMs);

    return () => {
      if (animRef.current) clearInterval(animRef.current);
    };
  }, [points, map]);

  if (points.length === 0) return null;

  const pos = points[index] ?? points[0];

  return (
    <CircleMarker
      center={pos}
      radius={4}
      pathOptions={{
        color,
        fillColor: "#ffffff",
        fillOpacity: 0.9,
        weight: 2,
        opacity: 0.9,
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function FlightPath({
  from,
  to,
  type,
  animated = true,
}: FlightPathProps) {
  const style = STYLES[type];

  // Calculate the arc points (memoized so it only recalculates when coords change)
  const arcPoints = useMemo(() => calculateArcPoints(from, to, 50), [from, to]);

  // Trail effect: a wider, more transparent line underneath
  const trailOptions = useMemo(
    () => ({
      color: style.color,
      weight: style.weight + 3,
      opacity: style.opacity * 0.25,
      dashArray: style.dashArray,
      lineCap: "round" as const,
      lineJoin: "round" as const,
      interactive: false,
    }),
    [style]
  );

  // Main line options
  const lineOptions = useMemo(
    () => ({
      color: style.color,
      weight: style.weight,
      opacity: style.opacity,
      dashArray: style.dashArray,
      lineCap: "round" as const,
      lineJoin: "round" as const,
      interactive: false,
    }),
    [style]
  );

  return (
    <>
      {/* Trail glow */}
      <Polyline positions={arcPoints} pathOptions={trailOptions} />

      {/* Main arc line */}
      <Polyline positions={arcPoints} pathOptions={lineOptions} />

      {/* Animated traveling dot */}
      {animated && <AnimatedDot points={arcPoints} color={style.dotColor} />}
    </>
  );
}
