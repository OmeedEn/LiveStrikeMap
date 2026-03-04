"use client";

import { memo, useEffect, useRef, useState } from "react";
import type { ConflictEvent } from "@/types/database";
import { EVENT_TYPE_COLORS, getEventTypeLabel } from "@/lib/event-types";
import { formatRelativeTime } from "@/utils/formatters";
import EventTypeIcon from "./EventTypeIcon";
import ConfidenceBadge from "./ConfidenceBadge";

interface EventCardProps {
  event: ConflictEvent;
  isSelected: boolean;
  isNew: boolean;
  onClick: (_eventId: string) => void;
  /** Callback to register/unregister the card DOM element for scroll-to-card. */
  onRefReady?: (_id: string, _el: HTMLButtonElement | null) => void;
}

/**
 * Truncate text to maxLen characters, adding ellipsis if needed.
 */
function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen).trimEnd() + "...";
}

/**
 * Individual event card displayed in the sidebar feed.
 * Shows type icon, summary, location, time, confidence, and source.
 * Color-coded left border based on event type.
 */
const EventCard = memo(function EventCard({
  event,
  isSelected,
  isNew,
  onClick,
  onRefReady,
}: EventCardProps) {
  const borderColor = EVENT_TYPE_COLORS[event.event_type];
  const [hasAnimated, setHasAnimated] = useState(!isNew);
  const cardRef = useRef<HTMLButtonElement>(null);

  // Register/unregister this card's DOM element with the parent feed
  useEffect(() => {
    if (onRefReady && cardRef.current) {
      onRefReady(event.id, cardRef.current);
    }
    return () => {
      if (onRefReady) {
        onRefReady(event.id, null);
      }
    };
  }, [event.id, onRefReady]);

  // Remove the "new" animation class after it plays once
  useEffect(() => {
    if (isNew && !hasAnimated) {
      const timer = setTimeout(() => setHasAnimated(true), 500);
      return () => clearTimeout(timer);
    }
  }, [isNew, hasAnimated]);

  const showEntrance = isNew && !hasAnimated;

  const description = event.description
    ? truncate(event.description, 100)
    : getEventTypeLabel(event.event_type);

  return (
    <button
      ref={cardRef}
      type="button"
      onClick={() => onClick(event.id)}
      className={`group relative w-full cursor-pointer rounded border text-left transition-all duration-200 ease-out ${showEntrance ? "animate-slide-down" : ""} ${
        isSelected
          ? "shadow-glow-green border-tactical-green/60 bg-tactical-green/5"
          : "border-tactical-border/60 bg-tactical-bg-card/80 hover:border-tactical-border hover:brightness-110"
      } `}
      style={{
        borderLeftWidth: "3px",
        borderLeftColor: isSelected ? "#22c55e" : borderColor,
      }}
    >
      {/* Card content */}
      <div className="px-3 py-2.5">
        {/* Top row: type icon + label + time */}
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <EventTypeIcon eventType={event.event_type} size={14} />
            <span className="font-rajdhani text-[11px] font-semibold uppercase tracking-wide text-tactical-muted">
              {getEventTypeLabel(event.event_type)}
            </span>
          </div>
          <span className="shrink-0 font-jetbrains text-[10px] text-tactical-muted/70">
            {formatRelativeTime(event.event_timestamp)}
          </span>
        </div>

        {/* Summary / description */}
        <p className="mb-1.5 font-rajdhani text-[13px] leading-snug text-tactical-text/90">
          {description}
        </p>

        {/* Bottom row: location + confidence + source */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1 text-tactical-muted/80">
            {/* Location pin icon */}
            <svg
              className="h-3 w-3 shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
            <span className="truncate font-rajdhani text-[11px]">
              {event.location_name}
              {event.country ? `, ${event.country}` : ""}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <ConfidenceBadge score={event.confidence_score} />
          </div>
        </div>

        {/* Source name */}
        <div className="mt-1.5 flex items-center justify-between">
          <span className="font-jetbrains text-[9px] uppercase tracking-wider text-tactical-muted/50">
            {event.source_name}
          </span>
          {event.is_confirmed && (
            <span className="font-jetbrains text-[9px] font-semibold text-tactical-green/70">
              CONFIRMED
            </span>
          )}
        </div>
      </div>
    </button>
  );
});

export default EventCard;
