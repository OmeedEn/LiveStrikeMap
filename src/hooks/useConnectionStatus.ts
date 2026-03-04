"use client";

import { useEventContext } from "@/context/EventContext";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type StatusText = "CONNECTED" | "DISCONNECTED" | "RECONNECTING";

interface UseConnectionStatusReturn {
  isConnected: boolean;
  statusText: StatusText;
  statusColor: string;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

/**
 * Simple convenience hook that reads the connection status from EventContext
 * and returns display-ready text and color values.
 */
export function useConnectionStatus(): UseConnectionStatusReturn {
  const { isConnected, error } = useEventContext();

  let statusText: StatusText;
  let statusColor: string;

  if (isConnected) {
    statusText = "CONNECTED";
    statusColor = "green";
  } else if (error) {
    // There is an error — show disconnected (not reconnecting)
    statusText = "DISCONNECTED";
    statusColor = "red";
  } else {
    // Not connected yet but no error — likely still initializing / reconnecting
    statusText = "RECONNECTING";
    statusColor = "yellow";
  }

  return { isConnected, statusText, statusColor };
}
