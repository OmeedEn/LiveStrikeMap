"use client";

import { useState, useCallback, useMemo } from "react";
import type { EventType } from "@/types/database";
import { EVENT_TYPE_COLORS, getEventTypeLabel } from "@/lib/event-types";
import type { EventFilters } from "@/hooks/useEventFilters";

// ---------------------------------------------------------------------------
// All known event types
// ---------------------------------------------------------------------------

const ALL_EVENT_TYPES: EventType[] = [
  "missile_strike",
  "drone_strike",
  "missile_launch",
  "drone_launch",
  "interception",
  "military_base",
  "troop_movement",
  "infrastructure_hit",
];

// Known countries for the Middle East focus
const KNOWN_COUNTRIES = ["Iran", "Israel", "Yemen", "Syria", "Iraq", "Lebanon"];

// Date presets
type DatePreset = "24h" | "7d" | "30d" | "all";

const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: "24h", label: "24H" },
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
  { value: "all", label: "ALL" },
];

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface FilterBarProps {
  filters: EventFilters;
  activeFilterCount: number;
  filteredCount: number;
  totalCount: number;
  onToggleType: (_type: EventType) => void;
  onToggleCountry: (_country: string) => void;
  onSetMinConfidence: (_value: number) => void;
  onSetDatePreset: (_preset: DatePreset) => void;
  onClearAll: () => void;
}

// ---------------------------------------------------------------------------
// Determine active date preset from filter state
// ---------------------------------------------------------------------------

function getActiveDatePreset(
  dateRange: [Date | null, Date | null]
): DatePreset | null {
  if (!dateRange[0] && !dateRange[1]) return "all";
  if (!dateRange[0] || dateRange[1]) return null;

  const diffMs = Date.now() - dateRange[0].getTime();
  const diffHours = diffMs / (1000 * 60 * 60);

  // Allow 1 hour tolerance for preset matching
  if (Math.abs(diffHours - 24) < 1) return "24h";
  if (Math.abs(diffHours - 168) < 1) return "7d";
  if (Math.abs(diffHours - 720) < 24) return "30d";

  return null;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function FilterBar({
  filters,
  activeFilterCount,
  filteredCount,
  totalCount,
  onToggleType,
  onToggleCountry,
  onSetMinConfidence,
  onSetDatePreset,
  onClearAll,
}: FilterBarProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const toggleExpand = useCallback(() => {
    setIsExpanded((prev) => !prev);
  }, []);

  const confidencePercent = Math.round(filters.minConfidence * 100);
  const activeDatePreset = useMemo(
    () => getActiveDatePreset(filters.dateRange),
    [filters.dateRange]
  );

  const isFiltering = filteredCount !== totalCount;

  return (
    <div className="border-b border-tactical-border/40">
      {/* Collapsed header - always visible */}
      <button
        type="button"
        onClick={toggleExpand}
        className="flex w-full items-center justify-between px-3 py-2 transition-colors hover:bg-tactical-bg-card/30"
      >
        <div className="flex items-center gap-2">
          {/* Filter icon */}
          <svg
            className="h-3.5 w-3.5 text-tactical-muted"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
            />
          </svg>
          <span className="font-jetbrains text-[10px] font-medium uppercase tracking-wider text-tactical-muted">
            FILTERS
          </span>
          {activeFilterCount > 0 && (
            <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-tactical-green/20 px-1 font-jetbrains text-[9px] font-bold text-tactical-green">
              {activeFilterCount}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isFiltering && (
            <span className="font-jetbrains text-[9px] text-tactical-muted/70">
              {filteredCount}/{totalCount}
            </span>
          )}
          {/* Chevron */}
          <svg
            className={`h-3 w-3 text-tactical-muted transition-transform duration-200 ${
              isExpanded ? "rotate-180" : ""
            }`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </div>
      </button>

      {/* Expanded filter controls */}
      {isExpanded && (
        <div className="space-y-3 px-3 pb-3">
          {/* --- Event Type chips --- */}
          <div>
            <span className="mb-1.5 block font-jetbrains text-[9px] font-medium uppercase tracking-wider text-tactical-muted/60">
              EVENT TYPE
            </span>
            <div className="flex flex-wrap gap-1">
              {ALL_EVENT_TYPES.map((type) => {
                const isActive = filters.types.includes(type);
                const color = EVENT_TYPE_COLORS[type];
                const noneSelected = filters.types.length === 0;

                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => onToggleType(type)}
                    className="rounded px-2 py-0.5 font-rajdhani text-[10px] font-semibold uppercase tracking-wide transition-all duration-150"
                    style={{
                      backgroundColor:
                        isActive || noneSelected
                          ? `${color}20`
                          : "transparent",
                      border: `1px solid ${isActive || noneSelected ? `${color}60` : `${color}25`}`,
                      color: color,
                      opacity: isActive || noneSelected ? 1 : 0.4,
                    }}
                    title={getEventTypeLabel(type)}
                  >
                    {getEventTypeLabel(type)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* --- Country chips --- */}
          <div>
            <span className="mb-1.5 block font-jetbrains text-[9px] font-medium uppercase tracking-wider text-tactical-muted/60">
              COUNTRY
            </span>
            <div className="flex flex-wrap gap-1">
              {KNOWN_COUNTRIES.map((country) => {
                const isActive = filters.countries.some(
                  (c) => c.toLowerCase() === country.toLowerCase()
                );
                const noneSelected = filters.countries.length === 0;

                return (
                  <button
                    key={country}
                    type="button"
                    onClick={() => onToggleCountry(country)}
                    className={`rounded border px-2 py-0.5 font-rajdhani text-[10px] font-semibold uppercase tracking-wide transition-all duration-150 ${
                      isActive
                        ? "border-tactical-green/60 bg-tactical-green/15 text-tactical-green"
                        : noneSelected
                          ? "border-tactical-border/50 bg-tactical-border/10 text-tactical-text/70"
                          : "border-tactical-border/30 bg-transparent text-tactical-muted/40"
                    }`}
                  >
                    {country}
                  </button>
                );
              })}
            </div>
          </div>

          {/* --- Confidence slider --- */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-jetbrains text-[9px] font-medium uppercase tracking-wider text-tactical-muted/60">
                MIN CONFIDENCE
              </span>
              <span className="font-jetbrains text-[10px] font-bold text-tactical-green">
                {confidencePercent}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={confidencePercent}
              onChange={(e) => onSetMinConfidence(parseInt(e.target.value) / 100)}
              className="confidence-slider w-full"
              aria-label="Minimum confidence level"
            />
          </div>

          {/* --- Date range presets --- */}
          <div>
            <span className="mb-1.5 block font-jetbrains text-[9px] font-medium uppercase tracking-wider text-tactical-muted/60">
              TIME RANGE
            </span>
            <div className="flex gap-1">
              {DATE_PRESETS.map((preset) => {
                const isActive = activeDatePreset === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => onSetDatePreset(preset.value)}
                    className={`flex-1 rounded border py-1 font-jetbrains text-[10px] font-bold uppercase tracking-wider transition-all duration-150 ${
                      isActive
                        ? "border-tactical-green/60 bg-tactical-green/15 text-tactical-green"
                        : "border-tactical-border/40 bg-transparent text-tactical-muted/60 hover:border-tactical-border/60 hover:text-tactical-muted"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* --- Clear all --- */}
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="flex w-full items-center justify-center gap-1.5 rounded border border-red-500/30 bg-red-500/5 py-1.5 font-jetbrains text-[10px] font-medium uppercase tracking-wider text-red-400 transition-colors hover:border-red-500/50 hover:bg-red-500/10"
            >
              {/* X icon */}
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
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
              CLEAR ALL FILTERS
            </button>
          )}
        </div>
      )}
    </div>
  );
}
