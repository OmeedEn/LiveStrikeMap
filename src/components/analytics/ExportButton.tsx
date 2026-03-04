"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ConflictEvent } from "@/types/database";
import { exportToCSV, exportToJSON } from "@/utils/export";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface ExportButtonProps {
  /** The currently filtered events to export. */
  events: ConflictEvent[];
  /** Optional filter info used to build the filename. */
  filterSummary?: string;
  /** Disable the button (e.g. when data is loading). */
  disabled?: boolean;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function ExportButton({
  events,
  filterSummary,
  disabled = false,
}: ExportButtonProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const summary = filterSummary || "all";

  const handleCSV = useCallback(() => {
    exportToCSV(events, summary);
    setOpen(false);
  }, [events, summary]);

  const handleJSON = useCallback(() => {
    exportToJSON(events, summary);
    setOpen(false);
  }, [events, summary]);

  const isEmpty = events.length === 0;
  const isDisabled = disabled || isEmpty;

  return (
    <div ref={containerRef} className="relative inline-block">
      {/* Main button */}
      <button
        type="button"
        disabled={isDisabled}
        onClick={() => setOpen((prev) => !prev)}
        className={[
          "flex items-center gap-2 rounded border px-3 py-1.5",
          "font-jetbrains text-xs uppercase tracking-wider transition-all",
          isDisabled
            ? "cursor-not-allowed border-tactical-border/50 bg-tactical-bg-card/50 text-tactical-muted/50"
            : "border-tactical-green/60 bg-tactical-bg-card text-tactical-green hover:border-tactical-green hover:bg-tactical-green/10",
        ].join(" ")}
      >
        {/* Download icon */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>

        <span>Export ({events.length})</span>

        {/* Chevron */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`transition-transform ${open ? "rotate-180" : ""}`}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {/* Dropdown menu */}
      {open && !isDisabled && (
        <div
          className={[
            "absolute right-0 z-50 mt-1 w-44 animate-fade-in rounded border",
            "border-tactical-green/30 bg-tactical-bg-card shadow-lg shadow-black/40",
          ].join(" ")}
        >
          <button
            type="button"
            onClick={handleCSV}
            className={[
              "flex w-full items-center gap-2 px-3 py-2 text-left",
              "font-jetbrains text-xs text-tactical-text transition-colors",
              "hover:bg-tactical-green/10 hover:text-tactical-green",
            ].join(" ")}
          >
            <span className="inline-block w-8 rounded bg-tactical-green/20 px-1 py-0.5 text-center text-[10px] font-bold text-tactical-green">
              CSV
            </span>
            <span>Comma-separated</span>
          </button>

          <div className="mx-2 border-t border-tactical-border/30" />

          <button
            type="button"
            onClick={handleJSON}
            className={[
              "flex w-full items-center gap-2 px-3 py-2 text-left",
              "font-jetbrains text-xs text-tactical-text transition-colors",
              "hover:bg-tactical-green/10 hover:text-tactical-green",
            ].join(" ")}
          >
            <span className="inline-block w-8 rounded bg-tactical-cyan/20 px-1 py-0.5 text-center text-[10px] font-bold text-tactical-cyan">
              JSON
            </span>
            <span>Full event data</span>
          </button>
        </div>
      )}
    </div>
  );
}
