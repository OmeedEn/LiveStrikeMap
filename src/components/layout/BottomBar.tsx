"use client";

import {
  TimelineSlider,
  PlaybackControls,
  DateRangePicker,
  ShareReplayButton,
} from "@/components/timeline";
import type { PlaybackSpeed, DatePreset } from "@/hooks/useTimeline";
import type { ConflictEvent } from "@/types/database";

// ---------------------------------------------------------------------------
// Layer types
// ---------------------------------------------------------------------------

interface Layer {
  id: string;
  label: string;
  color: string;
  active: boolean;
}

// ---------------------------------------------------------------------------
// Timeline props (passed down from page)
// ---------------------------------------------------------------------------

interface TimelineProps {
  isReplayMode: boolean;
  isPlaying: boolean;
  speed: PlaybackSpeed;
  currentTime: number;
  startTime: number;
  endTime: number;
  progress: number;
  formattedCurrentTime: string;
  formattedStartTime: string;
  formattedEndTime: string;
  activePreset: DatePreset | null;
  events: ConflictEvent[];
  onTogglePlayback: () => void;
  onCycleSpeed: () => void;
  onExitReplay: () => void;
  onTimeChange: (_time: number) => void;
  onApplyPreset: (_preset: DatePreset) => void;
  onSetDateRange: (_start: Date, _end: Date) => void;
}

// ---------------------------------------------------------------------------
// BottomBar props
// ---------------------------------------------------------------------------

interface BottomBarProps {
  layers?: Layer[];
  onToggleLayer?: (_id: string) => void;
  heatmapActive?: boolean;
  onToggleHeatmap?: () => void;
  timeline?: TimelineProps;
}

// ---------------------------------------------------------------------------
// Default layers
// ---------------------------------------------------------------------------

const defaultLayers: Layer[] = [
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
// LayerButton sub-component
// ---------------------------------------------------------------------------

function LayerButton({
  layer,
  onToggle,
}: {
  layer: Layer;
  onToggle?: (_id: string) => void;
}) {
  return (
    <button
      onClick={() => onToggle?.(layer.id)}
      className="group flex flex-shrink-0 items-center gap-1.5 rounded px-2.5 py-1.5 transition-all duration-200"
      style={{
        backgroundColor: layer.active ? `${layer.color}20` : "transparent",
        border: `1px solid ${layer.active ? `${layer.color}60` : `${layer.color}30`}`,
      }}
      title={layer.label}
    >
      {/* Indicator dot */}
      <span
        className="inline-block h-2 w-2 rounded-full transition-opacity duration-200"
        style={{
          backgroundColor: layer.color,
          opacity: layer.active ? 1 : 0.3,
          boxShadow: layer.active ? `0 0 6px ${layer.color}80` : "none",
        }}
      />
      {/* Label */}
      <span
        className="whitespace-nowrap font-rajdhani text-[10px] font-semibold uppercase tracking-wider transition-opacity duration-200"
        style={{
          color: layer.color,
          opacity: layer.active ? 1 : 0.4,
        }}
      >
        {layer.label}
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// BottomBar component
// ---------------------------------------------------------------------------

export default function BottomBar({
  layers = defaultLayers,
  onToggleLayer,
  heatmapActive = false,
  onToggleHeatmap,
  timeline,
}: BottomBarProps) {
  const isReplayMode = timeline?.isReplayMode ?? false;

  return (
    <footer className="fixed bottom-0 left-0 right-0 z-50 border-t border-tactical-green/20 bg-tactical-bg/95 backdrop-blur-sm">
      {/* Timeline slider row (only visible in replay mode) */}
      {isReplayMode && timeline && (
        <div className="flex items-center gap-3 border-b border-tactical-border/50 px-3 py-1.5">
          {/* Playback controls — left */}
          <div className="flex-shrink-0">
            <PlaybackControls
              isPlaying={timeline.isPlaying}
              speed={timeline.speed}
              onTogglePlayback={timeline.onTogglePlayback}
              onCycleSpeed={timeline.onCycleSpeed}
              onExitReplay={timeline.onExitReplay}
            />
          </div>

          {/* Slider — center, fills remaining space */}
          <div className="min-w-0 flex-1">
            <TimelineSlider
              currentTime={timeline.currentTime}
              startTime={timeline.startTime}
              endTime={timeline.endTime}
              progress={timeline.progress}
              formattedCurrentTime={timeline.formattedCurrentTime}
              formattedStartTime={timeline.formattedStartTime}
              formattedEndTime={timeline.formattedEndTime}
              events={timeline.events}
              onTimeChange={timeline.onTimeChange}
              isPlaying={timeline.isPlaying}
            />
          </div>

          {/* Share replay link — right */}
          <div className="flex-shrink-0">
            <ShareReplayButton />
          </div>
        </div>
      )}

      {/* Main bottom bar row */}
      <div className="flex h-14 items-center px-3">
        {/* Left: Layer toggles -- horizontally scrollable on mobile */}
        <div className="scrollbar-none flex flex-1 items-center gap-1.5 overflow-x-auto">
          {layers.map((layer) => (
            <LayerButton
              key={layer.id}
              layer={layer}
              onToggle={onToggleLayer}
            />
          ))}

          {/* Heatmap toggle */}
          <button
            onClick={onToggleHeatmap}
            className="group flex flex-shrink-0 items-center gap-1.5 rounded px-2.5 py-1.5 transition-all duration-200"
            style={{
              backgroundColor: heatmapActive
                ? "rgba(239, 68, 68, 0.12)"
                : "transparent",
              border: `1px solid ${heatmapActive ? "rgba(239, 68, 68, 0.6)" : "rgba(239, 68, 68, 0.3)"}`,
            }}
            title="Toggle Heatmap"
          >
            {/* Heatmap icon -- gradient circle */}
            <span
              className="inline-block h-2 w-2 rounded-full transition-opacity duration-200"
              style={{
                background: heatmapActive
                  ? "radial-gradient(circle, #ef4444 0%, #eab308 50%, #22c55e 100%)"
                  : "#ef4444",
                opacity: heatmapActive ? 1 : 0.3,
                boxShadow: heatmapActive
                  ? "0 0 6px rgba(239, 68, 68, 0.5)"
                  : "none",
              }}
            />
            <span
              className="whitespace-nowrap font-rajdhani text-[10px] font-semibold uppercase tracking-wider transition-opacity duration-200"
              style={{
                color: "#ef4444",
                opacity: heatmapActive ? 1 : 0.4,
              }}
            >
              Heatmap
            </span>
          </button>
        </div>

        {/* Right: Date range picker / timeline trigger */}
        <div className="ml-3 hidden flex-shrink-0 items-center gap-2 border-l border-tactical-border pl-3 sm:flex">
          {timeline ? (
            <DateRangePicker
              activePreset={timeline.activePreset}
              isReplayMode={isReplayMode}
              onApplyPreset={timeline.onApplyPreset}
              onSetDateRange={timeline.onSetDateRange}
            />
          ) : (
            <>
              <span className="font-jetbrains text-[10px] uppercase tracking-wider text-tactical-muted">
                TIMELINE
              </span>
              <div className="flex items-center gap-1">
                <div className="h-6 w-6 rounded border border-tactical-border bg-tactical-bg-card" />
                <div className="h-1 w-16 rounded-full bg-tactical-border" />
                <div className="h-6 w-6 rounded border border-tactical-border bg-tactical-bg-card" />
              </div>
            </>
          )}
        </div>
      </div>
    </footer>
  );
}
