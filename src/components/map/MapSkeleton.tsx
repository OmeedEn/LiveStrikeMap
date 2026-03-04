"use client";

import { RadarSweep } from "@/components/ui";

export default function MapSkeleton() {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-tactical-bg">
      {/* Grid overlay pattern */}
      <div
        className="pointer-events-none absolute inset-0 bg-grid-pattern bg-grid opacity-40"
        aria-hidden="true"
      />

      {/* Subtle radial glow behind radar */}
      <div
        className="pointer-events-none absolute inset-0 bg-radial-glow"
        aria-hidden="true"
      />

      {/* Scanline effect */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        <div className="h-px w-full animate-scanline-scroll bg-tactical-green/10" />
      </div>

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center">
        {/* Radar sweep animation */}
        <RadarSweep size={140} className="mb-8" />

        {/* Status text */}
        <h2 className="tactical-text-glow font-orbitron text-sm font-bold tracking-[0.3em] text-tactical-green">
          INITIALIZING TACTICAL MAP...
        </h2>

        {/* Progress indicator */}
        <div className="mt-4 flex items-center gap-2">
          <div className="h-1 w-1 animate-tactical-pulse rounded-full bg-tactical-green" />
          <p className="font-jetbrains text-[10px] tracking-wider text-tactical-muted">
            LOADING MAP TILES
          </p>
          <div
            className="h-1 w-1 animate-tactical-pulse rounded-full bg-tactical-green"
            style={{ animationDelay: "0.5s" }}
          />
        </div>

        {/* Coordinate readout */}
        <div className="mt-6 inline-flex items-center gap-3 rounded border border-tactical-green/10 bg-tactical-bg-card/50 px-4 py-2">
          <span className="font-jetbrains text-[10px] text-tactical-muted">
            LAT <span className="text-tactical-text">29.5000</span>
          </span>
          <span className="h-3 w-px bg-tactical-border" />
          <span className="font-jetbrains text-[10px] text-tactical-muted">
            LON <span className="text-tactical-text">47.5000</span>
          </span>
          <span className="h-3 w-px bg-tactical-border" />
          <span className="font-jetbrains text-[10px] text-tactical-muted">
            ZOOM <span className="text-tactical-text">5</span>
          </span>
        </div>
      </div>
    </div>
  );
}
