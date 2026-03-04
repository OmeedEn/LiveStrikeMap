"use client";

import { Suspense, useState, useCallback, useEffect } from "react";
import { TopBar, Sidebar, BottomBar, MobileOverlay } from "@/components/layout";
import { MapContainer } from "@/components/map";
import { EventFeed, FilterBar } from "@/components/feed";
import { SituationSummary } from "@/components/dashboard";
import { InfraPanel } from "@/components/infrastructure";
import ThreatLevelBanner from "@/components/alerts/ThreatLevelBanner";
import { NotificationPrompt } from "@/components/alerts";
import { ContentWarning } from "@/components/ui";
import { EventContextProvider, useEventContext } from "@/context/EventContext";
import { useEventFilters } from "@/hooks/useEventFilters";
import { useSoundAlerts } from "@/hooks/useSoundAlerts";
import { useThreatLevel } from "@/hooks/useThreatLevel";
import { useTimeline } from "@/hooks/useTimeline";

interface Layer {
  id: string;
  label: string;
  color: string;
  active: boolean;
}

const initialLayers: Layer[] = [
  {
    id: "missile_strike",
    label: "Missile Strike",
    color: "#ef4444",
    active: true,
  },
  { id: "drone_strike", label: "Drone Strike", color: "#f97316", active: true },
  {
    id: "missile_launch",
    label: "Missile Launch",
    color: "#eab308",
    active: true,
  },
  { id: "drone_launch", label: "Drone Launch", color: "#3b82f6", active: true },
  { id: "interception", label: "Interception", color: "#22c55e", active: true },
  {
    id: "military_base",
    label: "Military Base",
    color: "#6b7280",
    active: true,
  },
  {
    id: "troop_movement",
    label: "Troop Movement",
    color: "#a855f7",
    active: true,
  },
  {
    id: "infrastructure_hit",
    label: "Infrastructure",
    color: "#06b6d4",
    active: true,
  },
];

// ---------------------------------------------------------------------------
// Inner component that consumes EventContext
// ---------------------------------------------------------------------------

function HomeContent() {
  const { events, newEvent, isConnected } = useEventContext();

  // ---------------------------------------------------------------------------
  // Sound alerts -- watches for new events and plays severity-appropriate sounds
  // ---------------------------------------------------------------------------
  const soundAlerts = useSoundAlerts(newEvent);

  // ---------------------------------------------------------------------------
  // Threat level -- escalation tracking and banner visibility
  // ---------------------------------------------------------------------------
  const {
    threatLevel,
    eventsPerHour,
    isEscalating,
    previousLevel,
    showBanner,
    dismissBanner,
  } = useThreatLevel();

  // ---------------------------------------------------------------------------
  // Event filtering -- applies to BOTH map markers AND feed simultaneously
  // ---------------------------------------------------------------------------
  const {
    filters,
    filteredEvents,
    toggleType,
    toggleCountry,
    setMinConfidence,
    setDatePreset,
    clearAll,
    activeFilterCount,
  } = useEventFilters(events);

  // ---------------------------------------------------------------------------
  // Timeline replay -- event replay with playback controls and date range
  // ---------------------------------------------------------------------------
  const timeline = useTimeline(filteredEvents);

  // Use timeline-filtered events when in replay mode, otherwise use filter-only
  const displayEvents = timeline.isReplayMode
    ? timeline.filteredEvents
    : filteredEvents;

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [layers, setLayers] = useState<Layer[]>(initialLayers);
  const [isMobile, setIsMobile] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<string | null>(null);
  const [heatmapActive, setHeatmapActive] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((prev) => !prev);
  }, []);

  const closeSidebar = useCallback(() => {
    setSidebarOpen(false);
  }, []);

  const toggleLayer = useCallback((id: string) => {
    setLayers((prev) =>
      prev.map((layer) =>
        layer.id === id ? { ...layer, active: !layer.active } : layer
      )
    );
  }, []);

  const toggleHeatmap = useCallback(() => {
    setHeatmapActive((prev) => !prev);
  }, []);

  return (
    <div className="h-screen w-screen overflow-hidden bg-tactical-bg">
      {/* Content warning -- shown on first visit, dismissed to localStorage */}
      <ContentWarning />

      {/* Threat level banner -- appears above TopBar on HIGH/CRITICAL */}
      {showBanner && (
        <ThreatLevelBanner
          threatLevel={threatLevel}
          eventsPerHour={eventsPerHour}
          isEscalating={isEscalating}
          previousLevel={previousLevel}
          onDismiss={dismissBanner}
        />
      )}

      {/* Top navigation bar */}
      <TopBar isConnected={isConnected} soundAlerts={soundAlerts} />

      {/* Main content area -- fills space between top bar (48px), bottom bar (56px + timeline ~60px) */}
      <main
        className="absolute left-0 top-12 overflow-hidden transition-all duration-300"
        style={{
          right: sidebarOpen && !isMobile ? "380px" : "0px",
          bottom: timeline.isReplayMode ? "7.5rem" : "3.5rem",
        }}
      >
        {/* Tactical Leaflet map -- receives filtered/replayed events */}
        <MapContainer
          events={displayEvents}
          selectedEvent={selectedEvent}
          onEventSelect={setSelectedEvent}
          heatmapVisible={heatmapActive}
          isReplayMode={timeline.isReplayMode}
          replayCurrentTime={
            timeline.isReplayMode ? timeline.currentTime : undefined
          }
        />

        {/* AI Situation Summary -- floating panel, bottom-left of map */}
        {!isMobile && (
          <div className="pointer-events-none absolute bottom-4 left-4 z-20 w-[380px]">
            <div className="scrollbar-thin scrollbar-thumb-tactical-green/20 pointer-events-auto max-h-[50vh] overflow-y-auto">
              <SituationSummary />
            </div>
          </div>
        )}
      </main>

      {/* Right sidebar: FilterBar + EventFeed */}
      <Sidebar
        isOpen={sidebarOpen}
        onToggle={toggleSidebar}
        eventCount={displayEvents.length}
      >
        <div className="flex h-full flex-col">
          {/* Filter controls */}
          <FilterBar
            filters={filters}
            activeFilterCount={activeFilterCount}
            filteredCount={filteredEvents.length}
            totalCount={events.length}
            onToggleType={toggleType}
            onToggleCountry={toggleCountry}
            onSetMinConfidence={setMinConfidence}
            onSetDatePreset={setDatePreset}
            onClearAll={clearAll}
          />

          {/* Event feed -- receives filtered events */}
          <div className="scrollbar-thin scrollbar-thumb-tactical-green/20 min-h-0 flex-1 overflow-y-auto">
            <EventFeed
              onEventClick={setSelectedEvent}
              selectedEventId={selectedEvent}
              filteredEvents={displayEvents}
              totalCount={events.length}
            />

            {/* Infrastructure connectivity status */}
            <div className="border-t border-tactical-green/10 p-2">
              <InfraPanel />
            </div>
          </div>
        </div>
      </Sidebar>

      {/* Mobile overlay backdrop */}
      <MobileOverlay isVisible={sidebarOpen} onClose={closeSidebar} />

      {/* Push notification permission prompt (bottom-right corner) */}
      <NotificationPrompt />

      {/* Bottom control bar */}
      <BottomBar
        layers={layers}
        onToggleLayer={toggleLayer}
        heatmapActive={heatmapActive}
        onToggleHeatmap={toggleHeatmap}
        timeline={{
          isReplayMode: timeline.isReplayMode,
          isPlaying: timeline.isPlaying,
          speed: timeline.speed,
          currentTime: timeline.currentTime,
          startTime: timeline.startTime,
          endTime: timeline.endTime,
          progress: timeline.progress,
          formattedCurrentTime: timeline.formattedCurrentTime,
          formattedStartTime: timeline.formattedStartTime,
          formattedEndTime: timeline.formattedEndTime,
          activePreset: timeline.activePreset,
          events: filteredEvents,
          onTogglePlayback: timeline.togglePlayback,
          onCycleSpeed: timeline.cycleSpeed,
          onExitReplay: timeline.exitReplay,
          onTimeChange: timeline.setCurrentTime,
          onApplyPreset: timeline.applyPreset,
          onSetDateRange: timeline.setDateRange,
        }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page component with EventContext provider
// ---------------------------------------------------------------------------

export default function Home() {
  return (
    <EventContextProvider>
      <Suspense fallback={null}>
        <HomeContent />
      </Suspense>
    </EventContextProvider>
  );
}
