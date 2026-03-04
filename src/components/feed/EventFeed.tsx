"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useEventContext } from "@/context/EventContext";
import type { ConflictEvent } from "@/types/database";
import EventCard from "./EventCard";

// Track whether a selection change originated from the feed (click) vs map
type SelectionSource = "feed" | "external";

interface EventFeedProps {
  /** Called when a user clicks an event card. */
  onEventClick: (_eventId: string) => void;
  /** Currently selected event ID (if any). */
  selectedEventId: string | null;
  /** Pre-filtered events to display. When provided, the feed uses these instead of all events from context. */
  filteredEvents?: ConflictEvent[];
  /** Total unfiltered event count (for "X of Y" display in header). */
  totalCount?: number;
}

/**
 * Scrolling event feed that displays ConflictEvent cards in reverse
 * chronological order (newest first). Includes auto-scroll toggle and a
 * "N new events" indicator when scrolled down.
 */
export default function EventFeed({
  onEventClick,
  selectedEventId,
  filteredEvents,
  totalCount,
}: EventFeedProps) {
  const { events: allEvents, newEvent, clearNewEvent } = useEventContext();

  // Use filtered events when provided, otherwise fall back to all events from context
  const events = filteredEvents ?? allEvents;
  const total = totalCount ?? allEvents.length;
  const isFiltering = events.length !== total;

  const scrollRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const selectionSourceRef = useRef<SelectionSource>("external");
  const [autoScroll, setAutoScroll] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [newEventId, setNewEventId] = useState<string | null>(null);
  const prevEventCountRef = useRef(events.length);

  // Register a card ref for scroll-to-card functionality
  const registerCardRef = useCallback(
    (id: string, el: HTMLButtonElement | null) => {
      if (el) {
        cardRefs.current.set(id, el);
      } else {
        cardRefs.current.delete(id);
      }
    },
    []
  );

  // When selectedEventId changes from an external source (map click),
  // scroll the feed to show that card
  useEffect(() => {
    if (!selectedEventId) return;
    if (selectionSourceRef.current === "feed") {
      // Reset for next time -- don't scroll when the feed itself triggered it
      selectionSourceRef.current = "external";
      return;
    }

    // Scroll to the card with a small delay to allow rendering
    const timer = setTimeout(() => {
      const cardEl = cardRefs.current.get(selectedEventId);
      if (cardEl) {
        cardEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [selectedEventId]);

  // Wrap the original onEventClick to track selection source
  const handleEventClick = useCallback(
    (eventId: string) => {
      selectionSourceRef.current = "feed";
      onEventClick(eventId);
    },
    [onEventClick]
  );

  // Sort events newest first by event_timestamp
  const sortedEvents = [...events].sort(
    (a, b) =>
      new Date(b.event_timestamp).getTime() -
      new Date(a.event_timestamp).getTime()
  );

  // Track new events arriving
  useEffect(() => {
    if (newEvent) {
      setNewEventId(newEvent.id);

      if (autoScroll && scrollRef.current) {
        // Scroll to top where new events appear
        scrollRef.current.scrollTo({ top: 0, behavior: "smooth" });
      } else if (!autoScroll) {
        setPendingCount((prev) => prev + 1);
      }

      // Clear the newEvent flag after processing
      clearNewEvent();
    }
  }, [newEvent, autoScroll, clearNewEvent]);

  // Also detect batch changes (e.g. initial load)
  useEffect(() => {
    if (events.length > prevEventCountRef.current && !autoScroll) {
      const diff = events.length - prevEventCountRef.current;
      setPendingCount((prev) => prev + diff);
    }
    prevEventCountRef.current = events.length;
  }, [events.length, autoScroll]);

  // Clear the "new" animation state after a delay
  useEffect(() => {
    if (newEventId) {
      const timer = setTimeout(() => setNewEventId(null), 2000);
      return () => clearTimeout(timer);
    }
  }, [newEventId]);

  // Detect manual scrolling to auto-disable auto-scroll
  const handleScroll = useCallback(() => {
    if (!scrollRef.current) return;
    const { scrollTop } = scrollRef.current;

    // If user scrolled down, disable auto-scroll
    if (scrollTop > 50 && autoScroll) {
      setAutoScroll(false);
    }
  }, [autoScroll]);

  // Jump to top and reset pending count
  const scrollToTop = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
    setPendingCount(0);
    setAutoScroll(true);
  }, []);

  const toggleAutoScroll = useCallback(() => {
    setAutoScroll((prev) => {
      const next = !prev;
      if (next) {
        setPendingCount(0);
        scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      }
      return next;
    });
  }, []);

  return (
    <div className="flex h-full flex-col">
      {/* Feed controls header */}
      <div className="flex items-center justify-between border-b border-tactical-border/40 px-3 py-2">
        <span className="font-jetbrains text-[10px] text-tactical-muted">
          {isFiltering ? (
            <>
              <span className="text-tactical-green">{events.length}</span>
              <span className="text-tactical-muted/60">/{total}</span>
              {" "}EVENT{events.length !== 1 ? "S" : ""}
            </>
          ) : (
            <>
              {events.length} EVENT{events.length !== 1 ? "S" : ""}
            </>
          )}
        </span>
        <button
          type="button"
          onClick={toggleAutoScroll}
          className={`flex items-center gap-1.5 rounded px-2 py-0.5 font-jetbrains text-[9px] font-medium uppercase tracking-wider transition-colors ${
            autoScroll
              ? "bg-tactical-green/15 text-tactical-green"
              : "bg-tactical-border/30 text-tactical-muted hover:text-tactical-text"
          }`}
          title={autoScroll ? "Auto-scroll ON" : "Auto-scroll OFF"}
        >
          {/* Auto-scroll indicator dot */}
          <span
            className={`h-1.5 w-1.5 rounded-full transition-colors ${
              autoScroll ? "bg-tactical-green" : "bg-tactical-muted/50"
            }`}
          />
          AUTO
        </button>
      </div>

      {/* "N new events" banner */}
      {pendingCount > 0 && !autoScroll && (
        <button
          type="button"
          onClick={scrollToTop}
          className="mx-2 mt-2 flex items-center justify-center gap-1.5 rounded border border-tactical-green/30 bg-tactical-green/10 px-3 py-1.5 font-jetbrains text-[10px] font-medium text-tactical-green transition-colors hover:bg-tactical-green/20"
        >
          <svg
            className="h-3 w-3"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M5 10l7-7m0 0l7 7m-7-7v18"
            />
          </svg>
          {pendingCount} NEW EVENT{pendingCount !== 1 ? "S" : ""}
        </button>
      )}

      {/* Scrollable event list */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 space-y-1.5 overflow-y-auto p-2"
      >
        {sortedEvents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-3 h-8 w-8 rounded-full border border-tactical-green/20 bg-tactical-bg-card" />
            {isFiltering ? (
              <>
                <p className="font-rajdhani text-sm font-medium text-tactical-muted">
                  No matching events
                </p>
                <p className="mt-1 font-jetbrains text-[10px] text-tactical-muted/60">
                  ADJUST FILTERS TO SEE RESULTS
                </p>
              </>
            ) : (
              <>
                <p className="font-rajdhani text-sm font-medium text-tactical-muted">
                  No events yet
                </p>
                <p className="mt-1 font-jetbrains text-[10px] text-tactical-muted/60">
                  AWAITING DATA FEED
                </p>
              </>
            )}
          </div>
        ) : (
          sortedEvents.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              isSelected={selectedEventId === event.id}
              isNew={newEventId === event.id}
              onClick={handleEventClick}
              onRefReady={registerCardRef}
            />
          ))
        )}
      </div>
    </div>
  );
}
