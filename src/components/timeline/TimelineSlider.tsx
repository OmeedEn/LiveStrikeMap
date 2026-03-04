"use client";

import { useCallback, useMemo, useRef } from "react";
import type { ConflictEvent } from "@/types/database";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface TimelineSliderProps {
  /** Current playback position as epoch ms. */
  currentTime: number;
  /** Start of timeline range as epoch ms. */
  startTime: number;
  /** End of timeline range as epoch ms. */
  endTime: number;
  /** Progress fraction 0..1. */
  progress: number;
  /** Formatted current time (HH:MM:SS). */
  formattedCurrentTime: string;
  /** Formatted start label. */
  formattedStartTime: string;
  /** Formatted end label. */
  formattedEndTime: string;
  /** All events in the current range (for density markers). */
  events: ConflictEvent[];
  /** Called when user drags the thumb. */
  onTimeChange: (_time: number) => void;
  /** Whether playback is active (affects styling). */
  isPlaying: boolean;
}

// ---------------------------------------------------------------------------
// Density calculation — divide timeline into buckets and count events per bucket
// ---------------------------------------------------------------------------

const DENSITY_BUCKETS = 60;

function computeDensity(
  events: ConflictEvent[],
  startTime: number,
  endTime: number
): number[] {
  const range = endTime - startTime;
  if (range <= 0) return new Array(DENSITY_BUCKETS).fill(0) as number[];

  const buckets = new Array(DENSITY_BUCKETS).fill(0) as number[];
  const bucketSize = range / DENSITY_BUCKETS;

  for (const event of events) {
    const t = new Date(event.event_timestamp).getTime();
    if (t < startTime || t > endTime) continue;
    const idx = Math.min(
      Math.floor((t - startTime) / bucketSize),
      DENSITY_BUCKETS - 1
    );
    buckets[idx]++;
  }

  return buckets;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function TimelineSlider({
  currentTime,
  startTime,
  endTime,
  progress,
  formattedCurrentTime,
  formattedStartTime,
  formattedEndTime,
  events,
  onTimeChange,
  isPlaying,
}: TimelineSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  // Compute event density for tick marks
  const density = useMemo(
    () => computeDensity(events, startTime, endTime),
    [events, startTime, endTime]
  );
  const maxDensity = useMemo(
    () => Math.max(1, ...density),
    [density]
  );

  // Convert mouse/touch position to timeline time
  const positionToTime = useCallback(
    (clientX: number): number => {
      const track = trackRef.current;
      if (!track) return currentTime;
      const rect = track.getBoundingClientRect();
      const fraction = Math.max(
        0,
        Math.min(1, (clientX - rect.left) / rect.width)
      );
      return startTime + fraction * (endTime - startTime);
    },
    [currentTime, startTime, endTime]
  );

  // Mouse interaction handlers
  const handleTrackClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      onTimeChange(positionToTime(e.clientX));
    },
    [onTimeChange, positionToTime]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.preventDefault();
      onTimeChange(positionToTime(e.clientX));

      const handleMove = (moveEvent: MouseEvent) => {
        onTimeChange(positionToTime(moveEvent.clientX));
      };
      const handleUp = () => {
        document.removeEventListener("mousemove", handleMove);
        document.removeEventListener("mouseup", handleUp);
      };
      document.addEventListener("mousemove", handleMove);
      document.addEventListener("mouseup", handleUp);
    },
    [onTimeChange, positionToTime]
  );

  // Touch interaction handlers
  const handleTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const touch = e.touches[0];
      onTimeChange(positionToTime(touch.clientX));

      const handleMove = (moveEvent: TouchEvent) => {
        const t = moveEvent.touches[0];
        onTimeChange(positionToTime(t.clientX));
      };
      const handleEnd = () => {
        document.removeEventListener("touchmove", handleMove);
        document.removeEventListener("touchend", handleEnd);
      };
      document.addEventListener("touchmove", handleMove);
      document.addEventListener("touchend", handleEnd);
    },
    [onTimeChange, positionToTime]
  );

  return (
    <div className="flex w-full flex-col gap-1">
      {/* Current time display */}
      <div className="flex items-center justify-center">
        <span
          className={`font-jetbrains text-sm font-bold tracking-wider ${
            isPlaying
              ? "text-tactical-amber animate-tactical-pulse"
              : "text-tactical-amber/80"
          }`}
        >
          {formattedCurrentTime}
        </span>
      </div>

      {/* Slider track */}
      <div className="flex items-center gap-2">
        {/* Start label */}
        <span className="flex-shrink-0 font-jetbrains text-[9px] text-tactical-muted">
          {formattedStartTime}
        </span>

        {/* Track container */}
        <div
          ref={trackRef}
          className="relative flex h-6 flex-1 cursor-pointer items-center"
          onClick={handleTrackClick}
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
          role="slider"
          aria-label="Timeline position"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          tabIndex={0}
        >
          {/* Density sparkline (behind the track) */}
          <div className="absolute inset-x-0 bottom-0 flex h-3 items-end gap-px">
            {density.map((count, i) => (
              <div
                key={i}
                className="flex-1 rounded-t-sm transition-all duration-150"
                style={{
                  height: `${Math.max(2, (count / maxDensity) * 100)}%`,
                  backgroundColor:
                    count > 0
                      ? `rgba(34, 197, 94, ${0.15 + (count / maxDensity) * 0.4})`
                      : "rgba(34, 197, 94, 0.05)",
                }}
              />
            ))}
          </div>

          {/* Base track */}
          <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-tactical-border">
            {/* Filled portion */}
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-tactical-green/60 transition-[width] duration-75"
              style={{ width: `${progress * 100}%` }}
            />
          </div>

          {/* Thumb */}
          <div
            className="absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${progress * 100}%` }}
          >
            {/* Outer glow */}
            <div
              className={`h-4 w-4 rounded-full border-2 border-tactical-green bg-tactical-bg shadow-lg transition-shadow ${
                isPlaying
                  ? "shadow-tactical-green/40"
                  : "shadow-tactical-green/20"
              }`}
            >
              {/* Inner dot */}
              <div className="absolute inset-1 rounded-full bg-tactical-green" />
            </div>
          </div>
        </div>

        {/* End label */}
        <span className="flex-shrink-0 font-jetbrains text-[9px] text-tactical-muted">
          {formattedEndTime}
        </span>
      </div>
    </div>
  );
}
