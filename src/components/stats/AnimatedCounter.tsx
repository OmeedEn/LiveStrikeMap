"use client";

import { useEffect, useRef, useState, useCallback } from "react";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface AnimatedCounterProps {
  /** The target number to animate towards. */
  value: number;
  /** Label displayed below the number. */
  label: string;
  /** Color class for the number (Tailwind text-* class). */
  color?: string;
  /** Animation duration in milliseconds. Default: 500. */
  duration?: number;
}

// ---------------------------------------------------------------------------
// Easing
// ---------------------------------------------------------------------------

/** Ease-out cubic for smooth deceleration. */
function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Reusable animated number counter.
 *
 * Smoothly animates from the previous value to the new value using
 * requestAnimationFrame. Numbers render in JetBrains Mono, labels in Rajdhani.
 */
export default function AnimatedCounter({
  value,
  label,
  color = "text-tactical-green",
  duration = 500,
}: AnimatedCounterProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const previousValueRef = useRef(value);
  const rafRef = useRef<number | null>(null);

  const animate = useCallback(
    (from: number, to: number) => {
      // Cancel any in-progress animation
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }

      // If no change, skip animation
      if (from === to) {
        setDisplayValue(to);
        return;
      }

      const startTime = performance.now();

      function step(currentTime: number) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = easeOutCubic(progress);

        const current = Math.round(from + (to - from) * eased);
        setDisplayValue(current);

        if (progress < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          rafRef.current = null;
        }
      }

      rafRef.current = requestAnimationFrame(step);
    },
    [duration]
  );

  useEffect(() => {
    const prev = previousValueRef.current;
    previousValueRef.current = value;
    animate(prev, value);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [value, animate]);

  return (
    <div className="flex items-center gap-1.5">
      <span className="font-rajdhani text-[10px] font-medium uppercase tracking-wider text-tactical-muted">
        {label}
      </span>
      <span
        className={`font-jetbrains text-sm font-semibold tabular-nums ${color}`}
      >
        {displayValue.toLocaleString()}
      </span>
    </div>
  );
}
