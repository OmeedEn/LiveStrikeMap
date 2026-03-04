"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import type { ConflictEvent } from "@/types/database";
import { MOCK_EVENTS } from "@/lib/mock-data";
import type { RealtimeChannel } from "@supabase/supabase-js";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MAX_EVENTS = 500;

/**
 * Check if Supabase environment variables are configured.
 * We test against the raw env vars rather than importing the client module,
 * because supabase-client.ts throws immediately when the vars are missing.
 */
function isSupabaseConfigured(): boolean {
  return !!(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type ConnectionStatus = "connected" | "disconnected" | "error";

export interface UseRealtimeEventsReturn {
  events: ConflictEvent[];
  newEvent: ConflictEvent | null;
  isConnected: boolean;
  error: string | null;
}

// ---------------------------------------------------------------------------
// DB row transformer
// ---------------------------------------------------------------------------

/**
 * Supabase REST API returns PostGIS geography columns in different
 * formats depending on configuration. The `latitude` and `longitude`
 * generated columns are always present as plain numbers, so we can
 * rely on those directly. This function ensures the row is properly
 * typed as a ConflictEvent.
 */
function transformRow(row: Record<string, unknown>): ConflictEvent {
  return {
    id: row.id as string,
    event_type: row.event_type as ConflictEvent["event_type"],
    location: (row.location as string) ?? "",
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    location_name: row.location_name as string,
    country: row.country as string,
    description: (row.description as string) ?? null,
    weapon_type: (row.weapon_type as string) ?? null,
    source_id: (row.source_id as string) ?? null,
    source_name: row.source_name as string,
    source_url: (row.source_url as string) ?? null,
    confidence_score: Number(row.confidence_score),
    confidence_label:
      (row.confidence_label as ConflictEvent["confidence_label"]) ??
      "unverified",
    casualties_reported:
      row.casualties_reported != null ? Number(row.casualties_reported) : null,
    is_confirmed: Boolean(row.is_confirmed),
    flight_path: (row.flight_path as string) ?? null,
    launch_location: (row.launch_location as string) ?? null,
    launch_location_name: (row.launch_location_name as string) ?? null,
    raw_data: (row.raw_data as Record<string, unknown>) ?? null,
    corroboration_count: Number(row.corroboration_count ?? 1),
    event_timestamp: row.event_timestamp as string,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  };
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useRealtimeEvents(): UseRealtimeEventsReturn {
  const [events, setEvents] = useState<ConflictEvent[]>([]);
  const [newEvent, setNewEvent] = useState<ConflictEvent | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const [error, setError] = useState<string | null>(null);

  // Track the latest event timestamp so we can fill gaps on reconnect
  const lastTimestampRef = useRef<string | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const isMockRef = useRef<boolean>(false);

  // -----------------------------------------------------------------------
  // Update the last known timestamp whenever events change
  // -----------------------------------------------------------------------
  useEffect(() => {
    if (events.length > 0) {
      lastTimestampRef.current = events[0].created_at;
    }
  }, [events]);

  // -----------------------------------------------------------------------
  // Fetch initial events from Supabase, or fall back to mock data
  // -----------------------------------------------------------------------
  const fetchInitialEvents = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      isMockRef.current = true;
      setEvents(MOCK_EVENTS.slice(0, MAX_EVENTS));
      setStatus("connected");
      return;
    }

    try {
      // Dynamic import so the module is never evaluated when env vars are missing
      const { supabase } = await import("@/lib/supabase-client");

      const { data, error: fetchError } = await supabase
        .from("conflict_events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(MAX_EVENTS);

      if (fetchError) {
        console.error("[useRealtimeEvents] Initial fetch error:", fetchError);
        setError(fetchError.message);
        // Fall back to mock data on fetch error
        setEvents(MOCK_EVENTS.slice(0, MAX_EVENTS));
        isMockRef.current = true;
        return;
      }

      if (data && data.length > 0) {
        const transformed = data.map((row) =>
          transformRow(row as unknown as Record<string, unknown>)
        );
        setEvents(transformed);
      } else {
        // No data in DB yet — use mock data for now
        setEvents(MOCK_EVENTS.slice(0, MAX_EVENTS));
        isMockRef.current = true;
      }
    } catch (err) {
      console.error("[useRealtimeEvents] Unexpected error:", err);
      setError(err instanceof Error ? err.message : "Failed to fetch events");
      setEvents(MOCK_EVENTS.slice(0, MAX_EVENTS));
      isMockRef.current = true;
    }
  }, []);

  // -----------------------------------------------------------------------
  // Fetch events since a given timestamp (for gap-filling on reconnect)
  // -----------------------------------------------------------------------
  const fetchEventsSince = useCallback(async (since: string) => {
    if (!isSupabaseConfigured()) return;

    try {
      const { supabase } = await import("@/lib/supabase-client");

      const { data, error: fetchError } = await supabase
        .from("conflict_events")
        .select("*")
        .gt("created_at", since)
        .order("created_at", { ascending: false })
        .limit(MAX_EVENTS);

      if (fetchError) {
        console.error("[useRealtimeEvents] Gap-fill error:", fetchError);
        return;
      }

      if (data && data.length > 0) {
        const transformed = data.map((row) =>
          transformRow(row as unknown as Record<string, unknown>)
        );

        setEvents((prev) => {
          const existingIds = new Set(prev.map((e) => e.id));
          const newOnes = transformed.filter((e) => !existingIds.has(e.id));
          const merged = [...newOnes, ...prev];
          return merged.slice(0, MAX_EVENTS);
        });
      }
    } catch (err) {
      console.error("[useRealtimeEvents] Gap-fill unexpected error:", err);
    }
  }, []);

  // -----------------------------------------------------------------------
  // Subscribe to Supabase Realtime
  // -----------------------------------------------------------------------
  useEffect(() => {
    let mounted = true;

    async function setup() {
      // 1. Fetch initial events
      await fetchInitialEvents();

      // 2. If Supabase is not configured, skip realtime subscription
      if (!isSupabaseConfigured()) {
        if (mounted) setStatus("connected");
        return;
      }

      try {
        const { supabase } = await import("@/lib/supabase-client");

        const channel = supabase
          .channel("conflict_events_realtime")
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              schema: "public",
              table: "conflict_events",
            },
            (payload) => {
              if (!mounted) return;

              const row = payload.new as Record<string, unknown>;
              const event = transformRow(row);

              setEvents((prev) => {
                const updated = [event, ...prev];
                return updated.slice(0, MAX_EVENTS);
              });

              setNewEvent(event);
            }
          )
          .subscribe((subscriptionStatus) => {
            if (!mounted) return;

            switch (subscriptionStatus) {
              case "SUBSCRIBED":
                setStatus("connected");
                setError(null);

                // Fill any gap from between initial fetch and subscription
                if (lastTimestampRef.current) {
                  fetchEventsSince(lastTimestampRef.current);
                }
                break;

              case "CHANNEL_ERROR":
                setStatus("error");
                setError("Realtime channel error");
                break;

              case "TIMED_OUT":
                setStatus("error");
                setError("Realtime subscription timed out");
                break;

              case "CLOSED":
                setStatus("disconnected");
                break;
            }
          });

        channelRef.current = channel;
      } catch (err) {
        console.error("[useRealtimeEvents] Subscription error:", err);
        if (mounted) {
          setStatus("error");
          setError(
            err instanceof Error ? err.message : "Failed to subscribe"
          );
        }
      }
    }

    setup();

    return () => {
      mounted = false;
      if (channelRef.current) {
        // Dynamically import to unsubscribe
        import("@/lib/supabase-client").then(({ supabase }) => {
          if (channelRef.current) {
            supabase.removeChannel(channelRef.current);
            channelRef.current = null;
          }
        });
      }
    };
  }, [fetchInitialEvents, fetchEventsSince]);

  return {
    events,
    newEvent,
    isConnected: status === "connected",
    error,
  };
}
