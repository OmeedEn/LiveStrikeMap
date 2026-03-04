"use client";

import { useState, useEffect, useCallback, useRef } from "react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface UseNotificationsReturn {
  /** Whether the browser supports push notifications */
  isSupported: boolean;
  /** Current notification permission state */
  permission: NotificationPermission | "unsupported";
  /** Subscribe to push notifications */
  subscribe: () => Promise<boolean>;
  /** Unsubscribe from push notifications */
  unsubscribe: () => Promise<boolean>;
  /** Whether a subscription/unsubscription is in progress */
  isLoading: boolean;
  /** Last error message, if any */
  error: string | null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Convert a URL-safe base64 VAPID key to a Uint8Array for the
 * PushManager.subscribe() applicationServerKey option.
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Check if the browser supports all required Push Notification APIs.
 */
function checkSupport(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useNotifications(): UseNotificationsReturn {
  const [isSupported] = useState<boolean>(() => checkSupport());
  const [permission, setPermission] = useState<
    NotificationPermission | "unsupported"
  >(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }
    return Notification.permission;
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);

  // -------------------------------------------------------------------------
  // Register the service worker on mount
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (!isSupported) return;

    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        registrationRef.current = reg;
      })
      .catch((err) => {
        console.error("[useNotifications] SW registration failed:", err);
      });
  }, [isSupported]);

  // -------------------------------------------------------------------------
  // Subscribe to push notifications
  // -------------------------------------------------------------------------
  const subscribe = useCallback(async (): Promise<boolean> => {
    if (!isSupported) {
      setError("Push notifications are not supported in this browser.");
      return false;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Request permission
      const perm = await Notification.requestPermission();
      setPermission(perm);

      if (perm !== "granted") {
        setError("Notification permission was denied.");
        setIsLoading(false);
        return false;
      }

      // Ensure service worker is ready
      const registration =
        registrationRef.current ||
        (await navigator.serviceWorker.ready);
      registrationRef.current = registration;

      // Check for existing subscription
      let subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
        if (!vapidKey) {
          setError("VAPID public key is not configured.");
          setIsLoading(false);
          return false;
        }

        const applicationServerKey = urlBase64ToUint8Array(vapidKey);
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: applicationServerKey.buffer as ArrayBuffer,
        });
      }

      // Send subscription to server
      const response = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: subscription.endpoint,
          keys: subscription.toJSON().keys,
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        throw new Error(`Server rejected subscription: ${body}`);
      }

      setIsLoading(false);
      return true;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to subscribe";
      setError(msg);
      console.error("[useNotifications] Subscribe error:", err);
      setIsLoading(false);
      return false;
    }
  }, [isSupported]);

  // -------------------------------------------------------------------------
  // Unsubscribe from push notifications
  // -------------------------------------------------------------------------
  const unsubscribe = useCallback(async (): Promise<boolean> => {
    if (!isSupported) return false;

    setIsLoading(true);
    setError(null);

    try {
      const registration =
        registrationRef.current ||
        (await navigator.serviceWorker.ready);

      const subscription = await registration.pushManager.getSubscription();

      if (subscription) {
        // Notify server to remove subscription
        await fetch("/api/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });

        // Unsubscribe locally
        await subscription.unsubscribe();
      }

      setIsLoading(false);
      return true;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to unsubscribe";
      setError(msg);
      console.error("[useNotifications] Unsubscribe error:", err);
      setIsLoading(false);
      return false;
    }
  }, [isSupported]);

  return {
    isSupported,
    permission,
    subscribe,
    unsubscribe,
    isLoading,
    error,
  };
}
