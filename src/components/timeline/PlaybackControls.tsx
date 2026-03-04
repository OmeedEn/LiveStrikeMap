"use client";

import type { PlaybackSpeed } from "@/hooks/useTimeline";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface PlaybackControlsProps {
  isPlaying: boolean;
  speed: PlaybackSpeed;
  onTogglePlayback: () => void;
  onCycleSpeed: () => void;
  onExitReplay: () => void;
}

// ---------------------------------------------------------------------------
// Icons (inline SVG for zero dependencies)
// ---------------------------------------------------------------------------

function PlayIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="h-4 w-4"
    >
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="h-4 w-4"
    >
      <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="h-3.5 w-3.5"
    >
      <path d="M6 6h12v12H6z" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function PlaybackControls({
  isPlaying,
  speed,
  onTogglePlayback,
  onCycleSpeed,
  onExitReplay,
}: PlaybackControlsProps) {
  return (
    <div className="flex items-center gap-1.5">
      {/* Play / Pause */}
      <button
        onClick={onTogglePlayback}
        className={`flex h-7 w-7 items-center justify-center rounded border transition-all duration-200 ${
          isPlaying
            ? "border-tactical-amber/60 bg-tactical-amber/10 text-tactical-amber hover:bg-tactical-amber/20"
            : "border-tactical-green/60 bg-tactical-green/10 text-tactical-green hover:bg-tactical-green/20"
        }`}
        title={isPlaying ? "Pause" : "Play"}
        aria-label={isPlaying ? "Pause playback" : "Start playback"}
      >
        {isPlaying ? <PauseIcon /> : <PlayIcon />}
      </button>

      {/* Speed selector */}
      <button
        onClick={onCycleSpeed}
        className="flex h-7 min-w-[3rem] items-center justify-center rounded border border-tactical-border bg-tactical-bg-card px-2 font-jetbrains text-[10px] font-bold text-tactical-green transition-all duration-200 hover:border-tactical-green/40 hover:bg-tactical-green/10"
        title={`Speed: ${speed}x (click to cycle)`}
        aria-label={`Playback speed ${speed}x, click to change`}
      >
        {speed}x
      </button>

      {/* Stop / Exit replay */}
      <button
        onClick={onExitReplay}
        className="flex h-7 w-7 items-center justify-center rounded border border-tactical-red/40 bg-tactical-red/10 text-tactical-red transition-all duration-200 hover:border-tactical-red/60 hover:bg-tactical-red/20"
        title="Exit replay mode"
        aria-label="Exit replay mode"
      >
        <StopIcon />
      </button>
    </div>
  );
}
