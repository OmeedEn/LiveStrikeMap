"use client";

import dynamic from "next/dynamic";
import MapSkeleton from "./MapSkeleton";
import type { ConflictEvent } from "@/types/database";

// ---------------------------------------------------------------------------
// Dynamic import of TacticalMap — SSR disabled because Leaflet requires
// the `window` global (DOM APIs) which does not exist during server rendering.
// ---------------------------------------------------------------------------

const TacticalMap = dynamic(() => import("./TacticalMap"), {
  ssr: false,
  loading: () => <MapSkeleton />,
});

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface MapContainerProps {
  events: ConflictEvent[];
  selectedEvent: string | null;
  onEventSelect: (_id: string) => void;
  heatmapVisible?: boolean;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function MapContainerWrapper({
  events,
  selectedEvent,
  onEventSelect,
  heatmapVisible = false,
}: MapContainerProps) {
  return (
    <div className="h-full w-full">
      <TacticalMap
        events={events}
        selectedEvent={selectedEvent}
        onEventSelect={onEventSelect}
        heatmapVisible={heatmapVisible}
      />
    </div>
  );
}
