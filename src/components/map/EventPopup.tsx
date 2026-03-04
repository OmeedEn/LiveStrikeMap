"use client";

import { useMemo } from "react";
import { Popup } from "react-leaflet";
import type {
  ConflictEvent,
  EventType,
  ConfidenceLabel,
} from "@/types/database";
import { EVENT_TYPE_COLORS, getEventTypeLabel } from "./markers/MarkerIcons";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/**
 * SVG mini-icons for the popup header (16x16 viewBox).
 * These are static, developer-defined strings -- NOT user input.
 */
const EVENT_TYPE_MINI_ICONS: Record<EventType, string> = {
  missile_strike:
    '<path d="M8 1L9.2 5.2L13 4L10.5 7.2L15 8L10.5 8.8L13 12L9.2 10.8L8 15L6.8 10.8L3 12L5.5 8.8L1 8L5.5 7.2L3 4L6.8 5.2Z" fill="currentColor"/>',
  drone_strike:
    '<path d="M8 1L15 8L8 15L1 8Z" fill="currentColor" opacity="0.85"/>',
  missile_launch:
    '<path d="M8 1L15 13H1Z" fill="currentColor" opacity="0.85"/>',
  drone_launch:
    '<path d="M8 2L14 8L8 14L2 8Z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="8" cy="8" r="2" fill="currentColor"/>',
  interception:
    '<path d="M8 1L13 4V9C13 11.9 11 14.3 8 15C5 14.3 3 11.9 3 9V4L8 1Z" fill="currentColor" opacity="0.3" stroke="currentColor" stroke-width="1"/><path d="M6 8L7.5 9.5L10.5 6.5" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"/>',
  military_base:
    '<rect x="3" y="3" width="10" height="10" rx="1.5" fill="currentColor" opacity="0.5" stroke="currentColor" stroke-width="1"/><rect x="5.5" y="5.5" width="5" height="5" rx="0.5" fill="currentColor"/>',
  troop_movement:
    '<circle cx="8" cy="8" r="6" fill="currentColor" opacity="0.15" stroke="currentColor" stroke-width="1"/><path d="M3 8H12M12 8L9 5M12 8L9 11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  infrastructure_hit:
    '<path d="M8 1L14 4.5V11.5L8 15L2 11.5V4.5Z" fill="currentColor" opacity="0.3" stroke="currentColor" stroke-width="1"/><path d="M8 5L11 7V11L8 13L5 11V7Z" fill="currentColor" opacity="0.6"/>',
};

/** Confidence badge colors */
function getConfidenceColor(score: number): string {
  if (score >= 0.8) return "#22c55e"; // green
  if (score >= 0.5) return "#eab308"; // yellow
  if (score >= 0.3) return "#f97316"; // orange
  return "#ef4444"; // red
}

function getConfidenceLabelText(label: ConfidenceLabel): string {
  const map: Record<ConfidenceLabel, string> = {
    confirmed: "Confirmed",
    high: "High",
    medium: "Medium",
    low: "Low",
    unverified: "Unverified",
  };
  return map[label];
}

/**
 * Renders the mini SVG icon for an event type.
 * The inner SVG paths are static constants defined in this module.
 */
function EventTypeIcon({
  eventType,
  color,
}: {
  eventType: EventType;
  color: string;
}) {
  // Safe: SVG paths are compile-time constants, not user-supplied data.
  /* eslint-disable react/no-danger */
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      style={{ color, flexShrink: 0 }}
      dangerouslySetInnerHTML={{
        __html: EVENT_TYPE_MINI_ICONS[eventType],
      }}
    />
  );
  /* eslint-enable react/no-danger */
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface EventPopupProps {
  event: ConflictEvent;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function EventPopup({ event }: EventPopupProps) {
  const color = EVENT_TYPE_COLORS[event.event_type];
  const confColor = getConfidenceColor(event.confidence_score);

  const { localTime, utcTime } = useMemo(() => {
    const d = new Date(event.event_timestamp);
    return {
      localTime: d.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }),
      utcTime:
        d.toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
          timeZone: "UTC",
        }) + " UTC",
    };
  }, [event.event_timestamp]);

  return (
    <Popup
      className="tactical-popup"
      closeButton={true}
      autoPan={true}
      maxWidth={320}
      minWidth={260}
    >
      <div
        style={{
          fontFamily: "'Rajdhani', 'Segoe UI', sans-serif",
          fontSize: "12px",
          lineHeight: "1.5",
          color: "#e2e8f0",
          maxWidth: "300px",
        }}
      >
        {/* Header: icon + event type + confidence badge */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "8px",
            paddingBottom: "6px",
            borderBottom: "1px solid rgba(34, 197, 94, 0.2)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <EventTypeIcon eventType={event.event_type} color={color} />
            <span
              style={{
                fontWeight: 700,
                fontSize: "13px",
                color,
                textTransform: "uppercase",
                letterSpacing: "0.5px",
              }}
            >
              {getEventTypeLabel(event.event_type)}
            </span>
          </div>

          {/* Confidence badge */}
          <span
            style={{
              fontSize: "10px",
              fontWeight: 600,
              padding: "1px 6px",
              borderRadius: "4px",
              backgroundColor: `${confColor}20`,
              color: confColor,
              border: `1px solid ${confColor}50`,
              whiteSpace: "nowrap",
            }}
          >
            {Math.round(event.confidence_score * 100)}%{" "}
            {getConfidenceLabelText(event.confidence_label)}
          </span>
        </div>

        {/* Description */}
        {event.description && (
          <p
            style={{
              margin: "0 0 8px 0",
              color: "#cbd5e1",
              fontSize: "11.5px",
              lineHeight: "1.45",
            }}
          >
            {event.description}
          </p>
        )}

        {/* Location + country */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "4px",
            marginBottom: "4px",
            color: "#94a3b8",
            fontSize: "11px",
          }}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            fill="none"
            style={{ flexShrink: 0 }}
          >
            <path
              d="M6 1C4.07 1 2.5 2.57 2.5 4.5C2.5 7.25 6 11 6 11C6 11 9.5 7.25 9.5 4.5C9.5 2.57 7.93 1 6 1Z"
              stroke="#64748b"
              strokeWidth="1"
              fill="none"
            />
            <circle cx="6" cy="4.5" r="1.5" fill="#64748b" />
          </svg>
          <span>
            {event.location_name}, {event.country}
          </span>
        </div>

        {/* Timestamp */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "4px",
            marginBottom: "6px",
            color: "#64748b",
            fontSize: "10.5px",
          }}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            fill="none"
            style={{ flexShrink: 0 }}
          >
            <circle
              cx="6"
              cy="6"
              r="5"
              stroke="#475569"
              strokeWidth="1"
              fill="none"
            />
            <path
              d="M6 3V6.5L8.5 8"
              stroke="#475569"
              strokeWidth="1"
              strokeLinecap="round"
            />
          </svg>
          <span>
            {localTime} <span style={{ color: "#475569" }}>|</span> {utcTime}
          </span>
        </div>

        {/* Divider */}
        <div
          style={{
            height: "1px",
            background: "rgba(34, 197, 94, 0.12)",
            margin: "6px 0",
          }}
        />

        {/* Details grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "4px 12px",
            fontSize: "10.5px",
          }}
        >
          {/* Weapon type */}
          {event.weapon_type && (
            <div>
              <span
                style={{
                  color: "#475569",
                  textTransform: "uppercase",
                  fontSize: "9px",
                  letterSpacing: "0.5px",
                }}
              >
                Weapon
              </span>
              <div style={{ color: "#94a3b8", fontWeight: 500 }}>
                {event.weapon_type}
              </div>
            </div>
          )}

          {/* Casualties */}
          {event.casualties_reported != null &&
            event.casualties_reported > 0 && (
              <div>
                <span
                  style={{
                    color: "#475569",
                    textTransform: "uppercase",
                    fontSize: "9px",
                    letterSpacing: "0.5px",
                  }}
                >
                  Casualties
                </span>
                <div style={{ color: "#ef4444", fontWeight: 600 }}>
                  {event.casualties_reported} reported
                </div>
              </div>
            )}

          {/* Source */}
          <div>
            <span
              style={{
                color: "#475569",
                textTransform: "uppercase",
                fontSize: "9px",
                letterSpacing: "0.5px",
              }}
            >
              Source
            </span>
            <div style={{ color: "#94a3b8", fontWeight: 500 }}>
              {event.source_url ? (
                <a
                  href={event.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "#22c55e", textDecoration: "none" }}
                >
                  {event.source_name}
                </a>
              ) : (
                event.source_name
              )}
            </div>
          </div>

          {/* Corroboration */}
          <div>
            <span
              style={{
                color: "#475569",
                textTransform: "uppercase",
                fontSize: "9px",
                letterSpacing: "0.5px",
              }}
            >
              Sources
            </span>
            <div style={{ color: "#94a3b8", fontWeight: 500 }}>
              {event.corroboration_count} corroborating
            </div>
          </div>
        </div>

        {/* Launch location (if flight path exists) */}
        {event.launch_location_name && (
          <div
            style={{
              marginTop: "6px",
              padding: "4px 6px",
              borderRadius: "4px",
              backgroundColor: "rgba(239, 68, 68, 0.08)",
              border: "1px solid rgba(239, 68, 68, 0.15)",
              fontSize: "10px",
              color: "#94a3b8",
            }}
          >
            <span
              style={{
                color: "#ef4444",
                fontWeight: 600,
                fontSize: "9px",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
              }}
            >
              Origin:
            </span>{" "}
            {event.launch_location_name}
          </div>
        )}

        {/* Coordinates footer */}
        <div
          style={{
            marginTop: "6px",
            fontSize: "9.5px",
            color: "#475569",
            fontFamily: "'JetBrains Mono', monospace",
            letterSpacing: "0.3px",
          }}
        >
          {event.latitude.toFixed(4)}N, {event.longitude.toFixed(4)}E
        </div>
      </div>
    </Popup>
  );
}
