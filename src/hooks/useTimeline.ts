"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import type { ConflictEvent } from "@/types/database";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type PlaybackSpeed = 1 | 2 | 5 | 10;
export type DatePreset = "24h" | "7d" | "30d" | "all";

export interface TimelineState {
  /** Whether playback is active. */
  isPlaying: boolean;
  /** Playback speed multiplier. */
  speed: PlaybackSpeed;
  /** Current replay position as epoch ms. */
  currentTime: number;
  /** Start of the replay window as epoch ms. */
  startTime: number;
  /** End of the replay window as epoch ms. */
  endTime: number;
  /** Whether the user has entered replay mode. */
  isReplayMode: boolean;
}

export interface UseTimelineReturn extends TimelineState {
  /** Start or resume playback. */
  play: () => void;
  /** Pause playback. */
  pause: () => void;
  /** Toggle play/pause. */
  togglePlayback: () => void;
  /** Set the playback speed. */
  setSpeed: (_speed: PlaybackSpeed) => void;
  /** Cycle to next speed: 1 -> 2 -> 5 -> 10 -> 1. */
  cycleSpeed: () => void;
  /** Set the current playback time (e.g. from slider drag). */
  setCurrentTime: (_time: number) => void;
  /** Set a custom date range and enter replay mode. */
  setDateRange: (_start: Date, _end: Date) => void;
  /** Apply a preset date range and enter replay mode. */
  applyPreset: (_preset: DatePreset) => void;
  /** Exit replay mode and return to live view. */
  exitReplay: () => void;
  /** Events filtered by the current replay position. */
  filteredEvents: ConflictEvent[];
  /** The active date preset, or null if custom. */
  activePreset: DatePreset | null;
  /** Progress as 0..1 fraction through the timeline. */
  progress: number;
  /** Formatted current time string (HH:MM:SS). */
  formattedCurrentTime: string;
  /** Formatted start time string. */
  formattedStartTime: string;
  /** Formatted end time string. */
  formattedEndTime: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SPEEDS: PlaybackSpeed[] = [1, 2, 5, 10];

const PRESET_DURATIONS: Record<Exclude<DatePreset, "all">, number> = {
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
};

// How many real ms per "tick" in the timeline. At 1x, 1 real second = 1 minute
// of timeline progression. This makes replaying reasonable.
const MS_PER_TIMELINE_MINUTE = 60_000;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatTime(epochMs: number): string {
  const d = new Date(epochMs);
  return d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function formatDateTime(epochMs: number): string {
  const d = new Date(epochMs);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useTimeline(events: ConflictEvent[]): UseTimelineReturn {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  // -------------------------------------------------------------------------
  // State
  // -------------------------------------------------------------------------

  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeedState] = useState<PlaybackSpeed>(1);
  const [isReplayMode, setIsReplayMode] = useState(false);
  const [activePreset, setActivePreset] = useState<DatePreset | null>(null);

  // Time bounds and cursor
  const [startTime, setStartTime] = useState<number>(() => {
    const param = searchParams.get("replay_start");
    if (param) return new Date(param).getTime();
    return Date.now() - 24 * 60 * 60 * 1000;
  });

  const [endTime, setEndTime] = useState<number>(() => {
    const param = searchParams.get("replay_end");
    if (param) return new Date(param).getTime();
    return Date.now();
  });

  const [currentTime, setCurrentTimeState] = useState<number>(() => {
    const param = searchParams.get("replay_at");
    if (param) return new Date(param).getTime();
    return Date.now() - 24 * 60 * 60 * 1000;
  });

  // Initialize replay mode from URL params
  const initializedRef = useRef(false);
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    if (searchParams.get("replay_start")) {
      setIsReplayMode(true);
    }
  }, [searchParams]);

  // -------------------------------------------------------------------------
  // Playback animation loop
  // -------------------------------------------------------------------------

  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);

  useEffect(() => {
    if (!isPlaying || !isReplayMode) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    lastFrameRef.current = performance.now();

    const tick = (now: number) => {
      const realDeltaMs = now - lastFrameRef.current;
      lastFrameRef.current = now;

      // Advance timeline: speed * realDelta scaled so 1x = 1 minute/second
      const timelineDelta =
        speed * realDeltaMs * (MS_PER_TIMELINE_MINUTE / 1000);

      setCurrentTimeState((prev) => {
        const next = prev + timelineDelta;
        if (next >= endTime) {
          setIsPlaying(false);
          return endTime;
        }
        return next;
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying, isReplayMode, speed, endTime]);

  // -------------------------------------------------------------------------
  // URL sync (debounced to avoid excessive updates during playback)
  // -------------------------------------------------------------------------

  const urlSyncRef = useRef(false);
  useEffect(() => {
    if (!urlSyncRef.current) {
      urlSyncRef.current = true;
      return;
    }

    if (!isReplayMode) {
      // Clear replay params when exiting
      const params = new URLSearchParams(searchParams.toString());
      params.delete("replay_start");
      params.delete("replay_end");
      params.delete("replay_at");
      const qs = params.toString();
      const newUrl = qs ? `${pathname}?${qs}` : pathname;
      router.replace(newUrl, { scroll: false });
      return;
    }

    // Only sync when paused (avoid spamming URL updates during playback)
    if (isPlaying) return;

    const params = new URLSearchParams(searchParams.toString());
    params.set("replay_start", new Date(startTime).toISOString());
    params.set("replay_end", new Date(endTime).toISOString());
    params.set("replay_at", new Date(currentTime).toISOString());
    const qs = params.toString();
    const newUrl = qs ? `${pathname}?${qs}` : pathname;
    router.replace(newUrl, { scroll: false });
  }, [
    isReplayMode,
    isPlaying,
    startTime,
    endTime,
    currentTime,
    pathname,
    router,
    searchParams,
  ]);

  // -------------------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------------------

  const play = useCallback(() => {
    if (!isReplayMode) return;
    // If at end, restart from beginning
    setCurrentTimeState((prev) => {
      if (prev >= endTime) return startTime;
      return prev;
    });
    setIsPlaying(true);
  }, [isReplayMode, endTime, startTime]);

  const pause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const togglePlayback = useCallback(() => {
    if (isPlaying) {
      pause();
    } else {
      play();
    }
  }, [isPlaying, play, pause]);

  const setSpeed = useCallback((s: PlaybackSpeed) => {
    setSpeedState(s);
  }, []);

  const cycleSpeed = useCallback(() => {
    setSpeedState((prev) => {
      const idx = SPEEDS.indexOf(prev);
      return SPEEDS[(idx + 1) % SPEEDS.length];
    });
  }, []);

  const setCurrentTime = useCallback(
    (time: number) => {
      const clamped = Math.max(startTime, Math.min(endTime, time));
      setCurrentTimeState(clamped);
    },
    [startTime, endTime]
  );

  const setDateRange = useCallback((start: Date, end: Date) => {
    const s = start.getTime();
    const e = end.getTime();
    setStartTime(s);
    setEndTime(e);
    setCurrentTimeState(s);
    setIsReplayMode(true);
    setIsPlaying(false);
    setActivePreset(null);
  }, []);

  const applyPreset = useCallback(
    (preset: DatePreset) => {
      const now = Date.now();
      if (preset === "all") {
        // Use earliest event timestamp, or 30 days fallback
        const earliest =
          events.length > 0
            ? Math.min(
                ...events.map((e) => new Date(e.event_timestamp).getTime())
              )
            : now - 30 * 24 * 60 * 60 * 1000;
        setStartTime(earliest);
        setEndTime(now);
        setCurrentTimeState(earliest);
      } else {
        const duration = PRESET_DURATIONS[preset];
        setStartTime(now - duration);
        setEndTime(now);
        setCurrentTimeState(now - duration);
      }
      setIsReplayMode(true);
      setIsPlaying(false);
      setActivePreset(preset);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [events]
  );

  const exitReplay = useCallback(() => {
    setIsReplayMode(false);
    setIsPlaying(false);
    setActivePreset(null);
  }, []);

  // -------------------------------------------------------------------------
  // Filtered events (only events before currentTime in replay mode)
  // -------------------------------------------------------------------------

  const filteredEvents = useMemo(() => {
    if (!isReplayMode) return events;
    return events.filter((event) => {
      const eventTime = new Date(event.event_timestamp).getTime();
      return eventTime >= startTime && eventTime <= currentTime;
    });
  }, [events, isReplayMode, startTime, currentTime]);

  // -------------------------------------------------------------------------
  // Derived values
  // -------------------------------------------------------------------------

  const progress = useMemo(() => {
    const range = endTime - startTime;
    if (range <= 0) return 0;
    return Math.max(0, Math.min(1, (currentTime - startTime) / range));
  }, [currentTime, startTime, endTime]);

  const formattedCurrentTime = useMemo(
    () => formatTime(currentTime),
    [currentTime]
  );

  const formattedStartTime = useMemo(
    () => formatDateTime(startTime),
    [startTime]
  );

  const formattedEndTime = useMemo(() => formatDateTime(endTime), [endTime]);

  // -------------------------------------------------------------------------
  // Return
  // -------------------------------------------------------------------------

  return {
    isPlaying,
    speed,
    currentTime,
    startTime,
    endTime,
    isReplayMode,
    play,
    pause,
    togglePlayback,
    setSpeed,
    cycleSpeed,
    setCurrentTime,
    setDateRange,
    applyPreset,
    exitReplay,
    filteredEvents,
    activePreset,
    progress,
    formattedCurrentTime,
    formattedStartTime,
    formattedEndTime,
  };
}
