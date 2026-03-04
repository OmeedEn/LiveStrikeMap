"use client";

import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRealtimeEvents } from "@/hooks/useRealtimeEvents";
import type { ConflictEvent } from "@/types/database";

// ---------------------------------------------------------------------------
// Context value type
// ---------------------------------------------------------------------------

interface EventContextValue {
  /** All conflict events (newest first, max 500). */
  events: ConflictEvent[];
  /** The most recently received event via realtime, or null. */
  newEvent: ConflictEvent | null;
  /** Whether the Supabase Realtime channel is connected. */
  isConnected: boolean;
  /** Error message, if any. */
  error: string | null;
  /** Manually add an event (useful for testing / dev). */
  addEvent: (_event: ConflictEvent) => void;
  /** Clear the newEvent flag (after the UI has processed it). */
  clearNewEvent: () => void;
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const EventContext = createContext<EventContextValue | undefined>(undefined);

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function EventContextProvider({ children }: { children: ReactNode }) {
  const {
    events: realtimeEvents,
    newEvent: realtimeNewEvent,
    isConnected,
    error,
  } = useRealtimeEvents();

  // Local overrides for addEvent and clearNewEvent
  const [localEvents, setLocalEvents] = useState<ConflictEvent[]>([]);
  const [newEventOverride, setNewEventOverride] =
    useState<ConflictEvent | null>(null);
  const [clearedNewEvent, setClearedNewEvent] = useState(false);

  // Merge local events with realtime events (local prepended)
  const events =
    localEvents.length > 0
      ? [...localEvents, ...realtimeEvents]
      : realtimeEvents;

  // Determine the current newEvent
  const newEvent = clearedNewEvent
    ? null
    : (newEventOverride ?? realtimeNewEvent);

  // Reset the cleared flag whenever a genuinely new event comes in from realtime
  const prevRealtimeNewEventRef = useRef<ConflictEvent | null>(null);
  useEffect(() => {
    if (
      realtimeNewEvent &&
      realtimeNewEvent !== prevRealtimeNewEventRef.current
    ) {
      prevRealtimeNewEventRef.current = realtimeNewEvent;
      setClearedNewEvent(false);
      setNewEventOverride(null);
    }
  }, [realtimeNewEvent]);

  const addEvent = useCallback((event: ConflictEvent) => {
    setLocalEvents((prev) => [event, ...prev]);
    setNewEventOverride(event);
    setClearedNewEvent(false);
  }, []);

  const clearNewEvent = useCallback(() => {
    setClearedNewEvent(true);
    setNewEventOverride(null);
  }, []);

  return (
    <EventContext.Provider
      value={{
        events,
        newEvent,
        isConnected,
        error,
        addEvent,
        clearNewEvent,
      }}
    >
      {children}
    </EventContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Consumer hook
// ---------------------------------------------------------------------------

export function useEventContext(): EventContextValue {
  const context = useContext(EventContext);
  if (context === undefined) {
    throw new Error(
      "useEventContext must be used within an EventContextProvider"
    );
  }
  return context;
}
