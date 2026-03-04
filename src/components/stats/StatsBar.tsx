"use client";

import AnimatedCounter from "./AnimatedCounter";
import type { EventStats } from "@/hooks/useEventStats";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface StatsBarProps {
  stats: EventStats;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Horizontal stats bar showing animated counters for key event metrics.
 *
 * Displays: Total | Missiles | Drones | Interceptions
 *
 * Responsive: hidden on mobile (md:flex), shown inline on desktop.
 * Numbers use JetBrains Mono, labels use Rajdhani (via AnimatedCounter).
 */
export default function StatsBar({ stats }: StatsBarProps) {
  return (
    <div className="hidden flex-1 items-center justify-center gap-6 md:flex">
      <AnimatedCounter
        label="Total"
        value={stats.total}
        color="text-tactical-text"
      />
      <div className="h-4 w-px bg-tactical-border" />
      <AnimatedCounter
        label="Missiles"
        value={stats.missiles}
        color="text-tactical-red"
      />
      <div className="h-4 w-px bg-tactical-border" />
      <AnimatedCounter
        label="Drones"
        value={stats.drones}
        color="text-orange-400"
      />
      <div className="h-4 w-px bg-tactical-border" />
      <AnimatedCounter
        label="Intercept"
        value={stats.interceptions}
        color="text-tactical-green"
      />
    </div>
  );
}
