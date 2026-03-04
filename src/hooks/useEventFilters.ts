"use client";

import { useCallback, useMemo, useState, useEffect, useRef } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import type { ConflictEvent } from "@/types/database";
import type { EventType } from "@/types/database";

// ---------------------------------------------------------------------------
// Filter state type
// ---------------------------------------------------------------------------

export interface EventFilters {
  /** Selected event types (empty = all). */
  types: EventType[];
  /** Selected countries (empty = all). */
  countries: string[];
  /** Minimum confidence score 0-1 (default 0). */
  minConfidence: number;
  /** [start, end] date range. null = no limit on that side. */
  dateRange: [Date | null, Date | null];
}

const DEFAULT_FILTERS: EventFilters = {
  types: [],
  countries: [],
  minConfidence: 0,
  dateRange: [null, null],
};

// ---------------------------------------------------------------------------
// URL param helpers
// ---------------------------------------------------------------------------

function filtersToParams(filters: EventFilters): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.types.length > 0) {
    params.set("types", filters.types.join(","));
  }
  if (filters.countries.length > 0) {
    params.set("countries", filters.countries.join(","));
  }
  if (filters.minConfidence > 0) {
    params.set("confidence", filters.minConfidence.toFixed(2));
  }
  if (filters.dateRange[0]) {
    params.set("from", filters.dateRange[0].toISOString().slice(0, 10));
  }
  if (filters.dateRange[1]) {
    params.set("to", filters.dateRange[1].toISOString().slice(0, 10));
  }

  return params;
}

const VALID_EVENT_TYPES: Set<string> = new Set<string>([
  "missile_strike",
  "drone_strike",
  "missile_launch",
  "drone_launch",
  "interception",
  "military_base",
  "troop_movement",
  "infrastructure_hit",
]);

function paramsToFilters(params: URLSearchParams): EventFilters {
  const filters = { ...DEFAULT_FILTERS };

  const typesStr = params.get("types");
  if (typesStr) {
    filters.types = typesStr
      .split(",")
      .filter((t) => VALID_EVENT_TYPES.has(t)) as EventType[];
  }

  const countriesStr = params.get("countries");
  if (countriesStr) {
    filters.countries = countriesStr.split(",").filter(Boolean);
  }

  const confStr = params.get("confidence");
  if (confStr) {
    const val = parseFloat(confStr);
    if (!isNaN(val) && val >= 0 && val <= 1) {
      filters.minConfidence = val;
    }
  }

  const fromStr = params.get("from");
  const toStr = params.get("to");
  const fromDate = fromStr ? new Date(fromStr) : null;
  const toDate = toStr ? new Date(toStr) : null;
  filters.dateRange = [
    fromDate && !isNaN(fromDate.getTime()) ? fromDate : null,
    toDate && !isNaN(toDate.getTime()) ? toDate : null,
  ];

  return filters;
}

// ---------------------------------------------------------------------------
// Filter logic
// ---------------------------------------------------------------------------

export function filterEvents(
  events: ConflictEvent[],
  filters: EventFilters
): ConflictEvent[] {
  return events.filter((event) => {
    // Type filter
    if (
      filters.types.length > 0 &&
      !filters.types.includes(event.event_type)
    ) {
      return false;
    }

    // Country filter
    if (
      filters.countries.length > 0 &&
      !filters.countries.some(
        (c) => c.toLowerCase() === event.country.toLowerCase()
      )
    ) {
      return false;
    }

    // Confidence filter
    if (event.confidence_score < filters.minConfidence) {
      return false;
    }

    // Date range filter
    const eventTime = new Date(event.event_timestamp).getTime();
    if (filters.dateRange[0] && eventTime < filters.dateRange[0].getTime()) {
      return false;
    }
    if (filters.dateRange[1]) {
      // End of day for the "to" date
      const endOfDay =
        filters.dateRange[1].getTime() + 24 * 60 * 60 * 1000 - 1;
      if (eventTime > endOfDay) {
        return false;
      }
    }

    return true;
  });
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export interface UseEventFiltersReturn {
  filters: EventFilters;
  filteredEvents: ConflictEvent[];
  setTypes: (_types: EventType[]) => void;
  toggleType: (_type: EventType) => void;
  setCountries: (_countries: string[]) => void;
  toggleCountry: (_country: string) => void;
  setMinConfidence: (_value: number) => void;
  setDateRange: (_range: [Date | null, Date | null]) => void;
  setDatePreset: (_preset: "24h" | "7d" | "30d" | "all") => void;
  clearAll: () => void;
  activeFilterCount: number;
}

export function useEventFilters(
  events: ConflictEvent[]
): UseEventFiltersReturn {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  // Initialize from URL params on mount
  const [filters, setFilters] = useState<EventFilters>(() =>
    paramsToFilters(searchParams)
  );

  // Track whether we initialized from URL to avoid extra push on mount
  const initializedRef = useRef(false);

  // Sync URL on filter changes (skip the first render if it's from URL init)
  // Preserves non-filter params (e.g. replay_start, replay_end, replay_at)
  useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      return;
    }

    // Start from current URL params so we don't wipe timeline/replay params
    const params = new URLSearchParams(searchParams.toString());

    // Clear old filter keys first
    params.delete("types");
    params.delete("countries");
    params.delete("confidence");
    params.delete("from");
    params.delete("to");

    // Set active filter params
    if (filters.types.length > 0) {
      params.set("types", filters.types.join(","));
    }
    if (filters.countries.length > 0) {
      params.set("countries", filters.countries.join(","));
    }
    if (filters.minConfidence > 0) {
      params.set("confidence", filters.minConfidence.toFixed(2));
    }
    if (filters.dateRange[0]) {
      params.set("from", filters.dateRange[0].toISOString().slice(0, 10));
    }
    if (filters.dateRange[1]) {
      params.set("to", filters.dateRange[1].toISOString().slice(0, 10));
    }

    const queryString = params.toString();
    const newUrl = queryString ? `${pathname}?${queryString}` : pathname;
    router.replace(newUrl, { scroll: false });
  }, [filters, pathname, router, searchParams]);

  // Setters
  const setTypes = useCallback((types: EventType[]) => {
    setFilters((prev) => ({ ...prev, types }));
  }, []);

  const toggleType = useCallback((type: EventType) => {
    setFilters((prev) => {
      const exists = prev.types.includes(type);
      return {
        ...prev,
        types: exists
          ? prev.types.filter((t) => t !== type)
          : [...prev.types, type],
      };
    });
  }, []);

  const setCountries = useCallback((countries: string[]) => {
    setFilters((prev) => ({ ...prev, countries }));
  }, []);

  const toggleCountry = useCallback((country: string) => {
    setFilters((prev) => {
      const exists = prev.countries.some(
        (c) => c.toLowerCase() === country.toLowerCase()
      );
      return {
        ...prev,
        countries: exists
          ? prev.countries.filter(
              (c) => c.toLowerCase() !== country.toLowerCase()
            )
          : [...prev.countries, country],
      };
    });
  }, []);

  const setMinConfidence = useCallback((value: number) => {
    setFilters((prev) => ({
      ...prev,
      minConfidence: Math.max(0, Math.min(1, value)),
    }));
  }, []);

  const setDateRange = useCallback(
    (range: [Date | null, Date | null]) => {
      setFilters((prev) => ({ ...prev, dateRange: range }));
    },
    []
  );

  const setDatePreset = useCallback(
    (preset: "24h" | "7d" | "30d" | "all") => {
      if (preset === "all") {
        setFilters((prev) => ({ ...prev, dateRange: [null, null] }));
        return;
      }
      const now = new Date();
      const ms =
        preset === "24h"
          ? 24 * 60 * 60 * 1000
          : preset === "7d"
            ? 7 * 24 * 60 * 60 * 1000
            : 30 * 24 * 60 * 60 * 1000;
      const start = new Date(now.getTime() - ms);
      setFilters((prev) => ({ ...prev, dateRange: [start, null] }));
    },
    []
  );

  const clearAll = useCallback(() => {
    setFilters({ ...DEFAULT_FILTERS });
  }, []);

  // Filtered events
  const filteredEvents = useMemo(
    () => filterEvents(events, filters),
    [events, filters]
  );

  // Count active filters
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.types.length > 0) count++;
    if (filters.countries.length > 0) count++;
    if (filters.minConfidence > 0) count++;
    if (filters.dateRange[0] || filters.dateRange[1]) count++;
    return count;
  }, [filters]);

  return {
    filters,
    filteredEvents,
    setTypes,
    toggleType,
    setCountries,
    toggleCountry,
    setMinConfidence,
    setDateRange,
    setDatePreset,
    clearAll,
    activeFilterCount,
  };
}
