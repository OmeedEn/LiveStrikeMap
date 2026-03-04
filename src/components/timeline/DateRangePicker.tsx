"use client";

import { useCallback, useState } from "react";
import type { DatePreset } from "@/hooks/useTimeline";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface DateRangePickerProps {
  /** Currently active preset (null if custom range). */
  activePreset: DatePreset | null;
  /** Whether replay mode is active. */
  isReplayMode: boolean;
  /** Apply a preset date range. */
  onApplyPreset: (_preset: DatePreset) => void;
  /** Apply a custom date range. */
  onSetDateRange: (_start: Date, _end: Date) => void;
}

// ---------------------------------------------------------------------------
// Preset configuration
// ---------------------------------------------------------------------------

const PRESETS: { key: DatePreset; label: string }[] = [
  { key: "24h", label: "24H" },
  { key: "7d", label: "7D" },
  { key: "30d", label: "30D" },
  { key: "all", label: "ALL" },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function DateRangePicker({
  activePreset,
  isReplayMode,
  onApplyPreset,
  onSetDateRange,
}: DateRangePickerProps) {
  const [showCustom, setShowCustom] = useState(false);
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  const handlePresetClick = useCallback(
    (preset: DatePreset) => {
      setShowCustom(false);
      onApplyPreset(preset);
    },
    [onApplyPreset]
  );

  const handleCustomToggle = useCallback(() => {
    setShowCustom((prev) => !prev);
  }, []);

  const handleApplyCustom = useCallback(() => {
    if (!customStart || !customEnd) return;
    const start = new Date(customStart);
    const end = new Date(customEnd);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return;
    if (start >= end) return;
    onSetDateRange(start, end);
    setShowCustom(false);
  }, [customStart, customEnd, onSetDateRange]);

  return (
    <div className="flex items-center gap-1.5">
      {/* Replay label */}
      <span className="mr-1 font-jetbrains text-[9px] uppercase tracking-wider text-tactical-muted">
        REPLAY
      </span>

      {/* Preset buttons */}
      {PRESETS.map((preset) => (
        <button
          key={preset.key}
          onClick={() => handlePresetClick(preset.key)}
          className={`rounded px-2 py-1 font-rajdhani text-[10px] font-bold uppercase tracking-wider transition-all duration-200 ${
            isReplayMode && activePreset === preset.key
              ? "border border-tactical-green/60 bg-tactical-green/20 text-tactical-green"
              : "border border-tactical-border bg-tactical-bg-card text-tactical-muted hover:border-tactical-green/30 hover:text-tactical-green/70"
          }`}
          title={`Replay last ${preset.label}`}
        >
          {preset.label}
        </button>
      ))}

      {/* Custom range toggle */}
      <button
        onClick={handleCustomToggle}
        className={`rounded px-2 py-1 font-rajdhani text-[10px] font-bold uppercase tracking-wider transition-all duration-200 ${
          showCustom || (isReplayMode && activePreset === null)
            ? "border border-tactical-amber/60 bg-tactical-amber/20 text-tactical-amber"
            : "border border-tactical-border bg-tactical-bg-card text-tactical-muted hover:border-tactical-amber/30 hover:text-tactical-amber/70"
        }`}
        title="Custom date range"
      >
        CUSTOM
      </button>

      {/* Custom date inputs (expandable) */}
      {showCustom && (
        <div className="flex items-center gap-1.5">
          <input
            type="datetime-local"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="h-6 rounded border border-tactical-border bg-tactical-bg px-1.5 font-jetbrains text-[10px] text-tactical-text outline-none focus:border-tactical-amber/60"
            aria-label="Custom start date"
          />
          <span className="font-jetbrains text-[9px] text-tactical-muted">
            to
          </span>
          <input
            type="datetime-local"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="h-6 rounded border border-tactical-border bg-tactical-bg px-1.5 font-jetbrains text-[10px] text-tactical-text outline-none focus:border-tactical-amber/60"
            aria-label="Custom end date"
          />
          <button
            onClick={handleApplyCustom}
            disabled={!customStart || !customEnd}
            className="rounded border border-tactical-green/60 bg-tactical-green/20 px-2 py-0.5 font-rajdhani text-[10px] font-bold uppercase text-tactical-green transition-all duration-200 hover:bg-tactical-green/30 disabled:cursor-not-allowed disabled:opacity-40"
          >
            GO
          </button>
        </div>
      )}
    </div>
  );
}
