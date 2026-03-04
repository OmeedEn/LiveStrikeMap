"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import { TopBar, Sidebar, BottomBar, MobileOverlay } from "@/components/layout";
import { MapContainer } from "@/components/map";
import { EventFeed } from "@/components/feed";
import { EventContextProvider, useEventContext } from "@/context/EventContext";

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

/**
 * Compute aggregate stats from the live events array.
 */
function useEventStats() {
  const { events } = useEventContext();

  return useMemo(() => {
    const total = events.length;
    let missiles = 0;
    let drones = 0;
    let interceptions = 0;

    for (const e of events) {
      if (
        e.event_type === "missile_strike" ||
        e.event_type === "missile_launch"
      ) {
        missiles++;
      } else if (
        e.event_type === "drone_strike" ||
        e.event_type === "drone_launch"
      ) {
        drones++;
      } else if (e.event_type === "interception") {
        interceptions++;
      }
    }

    return { total, missiles, drones, interceptions };
  }, [events]);
}

// ---------------------------------------------------------------------------
// Inner component that consumes EventContext
// ---------------------------------------------------------------------------

function HomeContent() {
  const { events, isConnected } = useEventContext();
  const stats = useEventStats();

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
      {/* Top navigation bar */}
      <TopBar stats={stats} threatLevel="LOW" isConnected={isConnected} />

      {/* Main content area -- fills space between top bar (48px), bottom bar (56px) */}
      <main
        className="absolute bottom-14 left-0 top-12 overflow-hidden transition-all duration-300"
        style={{
          right: sidebarOpen && !isMobile ? "380px" : "0px",
        }}
      >
        {/* Tactical Leaflet map */}
        <MapContainer
          events={events}
          selectedEvent={selectedEvent}
          onEventSelect={setSelectedEvent}
          heatmapVisible={heatmapActive}
        />
      </main>

      {/* Right sidebar for event feed */}
      <Sidebar
        isOpen={sidebarOpen}
        onToggle={toggleSidebar}
        eventCount={events.length}
      >
        <EventFeed
          onEventClick={setSelectedEvent}
          selectedEventId={selectedEvent}
        />
      </Sidebar>

      {/* Mobile overlay backdrop */}
      <MobileOverlay isVisible={sidebarOpen} onClose={closeSidebar} />

      {/* Bottom control bar */}
      <BottomBar
        layers={layers}
        onToggleLayer={toggleLayer}
        heatmapActive={heatmapActive}
        onToggleHeatmap={toggleHeatmap}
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
      <HomeContent />
    </EventContextProvider>
  );
}
