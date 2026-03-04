/**
 * LiveStrikeMap - Service Worker for Web Push Notifications
 *
 * Handles push events, notification display, and click-to-focus behavior.
 * Registered from the useNotifications hook on the client side.
 */

// ---------------------------------------------------------------------------
// Push event handler
// ---------------------------------------------------------------------------

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload;
  try {
    payload = event.data.json();
  } catch {
    payload = {
      title: 'LiveStrikeMap Alert',
      body: event.data.text(),
      icon: '/icon-192.png',
      data: {},
    };
  }

  const title = payload.title || 'LiveStrikeMap Alert';
  const options = {
    body: payload.body || 'New conflict event detected.',
    icon: payload.icon || '/icon-192.png',
    badge: '/icon-192.png',
    tag: payload.data?.eventId || 'livestrikemap-alert',
    renotify: true,
    vibrate: [200, 100, 200],
    data: {
      eventId: payload.data?.eventId || null,
      lat: payload.data?.lat || null,
      lng: payload.data?.lng || null,
      url: payload.data?.url || '/',
    },
    actions: [
      { action: 'view', title: 'View on Map' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// ---------------------------------------------------------------------------
// Notification click handler - open app and focus window
// ---------------------------------------------------------------------------

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'dismiss') return;

  const data = event.notification.data || {};
  let targetUrl = '/';

  // If we have coordinates, navigate to map centered on the event
  if (data.lat && data.lng) {
    targetUrl = `/?lat=${data.lat}&lng=${data.lng}&zoom=10`;
    if (data.eventId) {
      targetUrl += `&event=${data.eventId}`;
    }
  } else if (data.url) {
    targetUrl = data.url;
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Try to focus an existing window
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          client.navigate(targetUrl);
          return;
        }
      }
      // No existing window - open a new one
      return self.clients.openWindow(targetUrl);
    })
  );
});

// ---------------------------------------------------------------------------
// Service worker lifecycle
// ---------------------------------------------------------------------------

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
