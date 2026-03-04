"use client";

import { useState, useEffect } from "react";

const STORAGE_KEY = "livestrikemap-content-warning-dismissed";

/**
 * ContentWarning -- a dismissible banner shown on first visit.
 *
 * Warns users that the dashboard displays real-time conflict data that may be
 * distressing. Once dismissed via the "I Understand" button, the preference is
 * persisted in localStorage so the banner does not reappear.
 */
export default function ContentWarning() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Only show if the user has not previously dismissed
    try {
      const dismissed = localStorage.getItem(STORAGE_KEY);
      if (dismissed !== "true") {
        setVisible(true);
      }
    } catch {
      // localStorage unavailable (SSR / private browsing) -- show by default
      setVisible(true);
    }
  }, []);

  const handleDismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(STORAGE_KEY, "true");
    } catch {
      // Silently ignore if localStorage is unavailable
    }
  };

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="relative mx-4 max-w-lg animate-fade-in">
        {/* Panel border */}
        <div className="rounded border border-tactical-amber/40 bg-tactical-bg shadow-[0_0_30px_rgba(245,158,11,0.15)]">
          {/* Corner brackets */}
          <div className="pointer-events-none absolute left-0 top-0 h-4 w-4 border-l-2 border-t-2 border-tactical-amber/60" />
          <div className="pointer-events-none absolute right-0 top-0 h-4 w-4 border-r-2 border-t-2 border-tactical-amber/60" />
          <div className="pointer-events-none absolute bottom-0 left-0 h-4 w-4 border-b-2 border-l-2 border-tactical-amber/60" />
          <div className="pointer-events-none absolute bottom-0 right-0 h-4 w-4 border-b-2 border-r-2 border-tactical-amber/60" />

          {/* Header */}
          <div className="border-b border-tactical-amber/20 px-6 py-4">
            <div className="flex items-center gap-3">
              {/* Warning icon */}
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded border border-tactical-amber/30 bg-tactical-amber/10">
                <svg
                  className="h-5 w-5 text-tactical-amber"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
                  />
                </svg>
              </div>
              <h2 className="font-orbitron text-sm font-semibold uppercase tracking-widest text-tactical-amber text-shadow-glow-amber">
                Content Advisory
              </h2>
            </div>
          </div>

          {/* Body */}
          <div className="px-6 py-5">
            <p className="mb-2 font-rajdhani text-base leading-relaxed text-tactical-text">
              This dashboard displays real-time conflict data including military
              strikes, armed engagements, and infrastructure damage reports.
            </p>
            <p className="font-rajdhani text-sm leading-relaxed text-tactical-muted">
              Content may be distressing. All data is sourced from publicly
              available open-source intelligence and is presented for
              informational purposes only.
            </p>
          </div>

          {/* Actions */}
          <div className="border-t border-tactical-amber/10 px-6 py-4">
            <button
              onClick={handleDismiss}
              className="w-full rounded border border-tactical-amber/30 bg-tactical-amber/10 px-6 py-2.5 font-orbitron text-xs font-semibold uppercase tracking-widest text-tactical-amber transition-all hover:border-tactical-amber/50 hover:bg-tactical-amber/20 hover:shadow-glow-amber focus:outline-none focus:ring-2 focus:ring-tactical-amber/30 focus:ring-offset-2 focus:ring-offset-tactical-bg"
            >
              I Understand
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
