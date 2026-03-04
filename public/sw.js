/**
 * LiveStrikeMap - Service Worker
 *
 * Handles:
 * 1. Web Push notification display and click-to-focus behavior
 * 2. Static asset caching (cache-first)
 * 3. API response caching (stale-while-revalidate)
 */

// ---------------------------------------------------------------------------
// Cache configuration
// ---------------------------------------------------------------------------

const STATIC_CACHE = 'lsm-static-v1';
const API_CACHE = 'lsm-api-v1';

/** Extensions that should be served cache-first. */
const CACHEABLE_EXTENSIONS = /\.(js|css|woff2?|ttf|otf|png|jpg|jpeg|svg|ico|webp)$/;

/** API paths that benefit from stale-while-revalidate caching. */
const CACHEABLE_API_PATHS = ['/api/health', '/api/summaries'];

/** Maximum age for cached API responses (5 minutes). */
const API_CACHE_MAX_AGE_MS = 5 * 60 * 1000;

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
// Fetch handler - caching strategies
// ---------------------------------------------------------------------------

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle GET requests from same origin
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Strategy 1: Cache-first for static assets (JS, CSS, fonts, images)
  if (CACHEABLE_EXTENSIONS.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        });
      })
    );
    return;
  }

  // Strategy 2: Stale-while-revalidate for select API routes
  if (CACHEABLE_API_PATHS.some((path) => url.pathname.startsWith(path))) {
    event.respondWith(
      caches.open(API_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          const fetchPromise = fetch(request)
            .then((response) => {
              if (response.ok) {
                cache.put(request, response.clone());
              }
              return response;
            })
            .catch(() => cached); // fall back to cache on network error

          // Return cached if fresh enough, otherwise wait for network
          if (cached) {
            const cachedDate = cached.headers.get('date');
            if (cachedDate) {
              const age = Date.now() - new Date(cachedDate).getTime();
              if (age < API_CACHE_MAX_AGE_MS) {
                return cached;
              }
            }
          }

          return fetchPromise;
        })
      )
    );
    return;
  }

  // All other requests: network only (default browser behavior)
});

// ---------------------------------------------------------------------------
// Service worker lifecycle
// ---------------------------------------------------------------------------

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // Clean up old caches when a new service worker activates
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== STATIC_CACHE && key !== API_CACHE)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});
