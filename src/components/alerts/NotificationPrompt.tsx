"use client";

import { useState, useEffect } from "react";
import { useNotifications } from "@/hooks/useNotifications";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DISMISS_KEY = "livestrikemap-notification-dismissed";

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Custom notification permission prompt with tactical dark styling.
 *
 * Only displays when:
 * - Browser supports push notifications
 * - Permission is "default" (not yet decided)
 * - User has not previously dismissed the prompt
 *
 * Stores dismissal state in localStorage so it does not re-appear.
 */
export function NotificationPrompt() {
  const { isSupported, permission, subscribe, isLoading } = useNotifications();
  const [isDismissed, setIsDismissed] = useState(true); // hidden by default until check
  const [isVisible, setIsVisible] = useState(false);

  // -------------------------------------------------------------------------
  // Check localStorage for previous dismissal on mount
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (typeof window === "undefined") return;

    const dismissed = localStorage.getItem(DISMISS_KEY);
    if (!dismissed) {
      setIsDismissed(false);
    }
  }, []);

  // -------------------------------------------------------------------------
  // Determine visibility
  // -------------------------------------------------------------------------
  useEffect(() => {
    const shouldShow =
      isSupported && permission === "default" && !isDismissed;
    setIsVisible(shouldShow);
  }, [isSupported, permission, isDismissed]);

  // -------------------------------------------------------------------------
  // Handlers
  // -------------------------------------------------------------------------
  const handleEnable = async () => {
    const success = await subscribe();
    if (success) {
      setIsVisible(false);
    }
    // If permission denied, hide anyway (browser remembers the denial)
    if (!success) {
      setIsVisible(false);
    }
  };

  const handleDismiss = () => {
    localStorage.setItem(DISMISS_KEY, "true");
    setIsDismissed(true);
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[9999] max-w-sm animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="rounded-lg border border-amber-500/30 bg-[#0a0a0f]/95 p-4 shadow-2xl shadow-amber-500/10 backdrop-blur-sm">
        {/* Header */}
        <div className="mb-3 flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/20">
            <svg
              className="h-4 w-4 text-amber-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
              />
            </svg>
          </div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-amber-400">
            Tactical Alerts
          </h3>
        </div>

        {/* Description */}
        <p className="mb-4 text-xs leading-relaxed text-gray-400">
          Enable push notifications to receive real-time alerts for critical and
          high-severity conflict events as they are detected by our OSINT
          pipeline.
        </p>

        {/* Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleEnable}
            disabled={isLoading}
            className="flex-1 rounded border border-amber-500/50 bg-amber-500/20 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-amber-400 transition-colors hover:bg-amber-500/30 disabled:opacity-50"
          >
            {isLoading ? "Enabling..." : "Enable Alerts"}
          </button>
          <button
            onClick={handleDismiss}
            className="rounded px-3 py-1.5 text-xs text-gray-500 transition-colors hover:text-gray-300"
          >
            Not Now
          </button>
        </div>
      </div>
    </div>
  );
}
