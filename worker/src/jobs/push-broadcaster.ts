/**
 * Push Notification Broadcaster for LiveStrikeMap
 *
 * Sends Web Push notifications to all subscribers when high-confidence
 * critical/high severity events are inserted into the database.
 *
 * Uses the web-push library with VAPID authentication.
 */

import webPush from 'web-push';
import { getSupabaseClient } from '../lib/supabase';
import { logger } from '../lib/logger';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Minimal event data needed to construct a push notification */
export interface PushEvent {
  id: string;
  event_type: string;
  location_name: string;
  country: string;
  description: string | null;
  confidence_score: number;
  latitude: number;
  longitude: number;
}

/** Severity mapping for event types */
type Severity = 'critical' | 'high' | 'medium' | 'low';

// ---------------------------------------------------------------------------
// Severity classification
// ---------------------------------------------------------------------------

const EVENT_SEVERITY: Record<string, Severity> = {
  missile_strike: 'critical',
  drone_strike: 'critical',
  infrastructure_hit: 'critical',
  missile_launch: 'high',
  drone_launch: 'high',
  interception: 'high',
  military_base: 'medium',
  troop_movement: 'low',
};

function getEventSeverity(eventType: string): Severity {
  return EVENT_SEVERITY[eventType] || 'low';
}

/**
 * Format the event type for human-readable display.
 * e.g., "missile_strike" -> "Missile Strike"
 */
function formatEventType(eventType: string): string {
  return eventType
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

// ---------------------------------------------------------------------------
// VAPID configuration
// ---------------------------------------------------------------------------

function configureVapid(): boolean {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const contact = process.env.VAPID_CONTACT || 'mailto:admin@livestrikemap.com';

  if (!publicKey || !privateKey) {
    logger.warn('Push broadcaster: VAPID keys not configured, skipping');
    return false;
  }

  webPush.setVapidDetails(contact, publicKey, privateKey);
  return true;
}

// ---------------------------------------------------------------------------
// Broadcast function
// ---------------------------------------------------------------------------

/**
 * Send push notifications for a high-confidence critical/high severity event.
 *
 * Flow:
 * 1. Check if event qualifies (critical/high severity, confidence > 0.7)
 * 2. Configure VAPID keys
 * 3. Fetch all subscriptions from push_subscriptions table
 * 4. Send notifications to each subscriber
 * 5. Clean up expired/invalid subscriptions
 */
export async function broadcastPushNotification(event: PushEvent): Promise<void> {
  // 1. Check severity qualification
  const severity = getEventSeverity(event.event_type);
  if (severity !== 'critical' && severity !== 'high') {
    logger.debug('Push broadcaster: event severity too low, skipping', {
      eventId: event.id,
      eventType: event.event_type,
      severity,
    });
    return;
  }

  // Check confidence threshold
  if (event.confidence_score < 0.7) {
    logger.debug('Push broadcaster: confidence too low, skipping', {
      eventId: event.id,
      confidence: event.confidence_score,
    });
    return;
  }

  // 2. Configure VAPID
  if (!configureVapid()) {
    return;
  }

  const supabase = getSupabaseClient();

  // 3. Fetch all subscriptions
  const { data: subscriptions, error: fetchError } = await supabase
    .from('push_subscriptions')
    .select('id, endpoint, keys, consecutive_failures')
    .lt('consecutive_failures', 3);

  if (fetchError) {
    logger.error('Push broadcaster: failed to fetch subscriptions', fetchError);
    return;
  }

  if (!subscriptions || subscriptions.length === 0) {
    logger.debug('Push broadcaster: no active subscriptions');
    return;
  }

  // 4. Build notification payload
  const severityLabel = severity.toUpperCase();
  const eventLabel = formatEventType(event.event_type);
  const locationText = event.country
    ? `${event.location_name}, ${event.country}`
    : event.location_name;

  const payload = JSON.stringify({
    title: `[${severityLabel}] ${eventLabel}`,
    body: `${locationText}${event.description ? ` - ${event.description.slice(0, 120)}` : ''}`,
    icon: '/icon-192.png',
    data: {
      eventId: event.id,
      lat: event.latitude,
      lng: event.longitude,
    },
  });

  // 5. Send to all subscribers and track failures
  const expiredIds: string[] = [];
  const failedIds: string[] = [];
  let sentCount = 0;

  const sendPromises = subscriptions.map(async (sub) => {
    const pushSubscription = {
      endpoint: sub.endpoint,
      keys: sub.keys as { p256dh: string; auth: string },
    };

    try {
      await webPush.sendNotification(pushSubscription, payload);
      sentCount++;

      // Reset failure count on success if it was > 0
      if (sub.consecutive_failures > 0) {
        await supabase
          .from('push_subscriptions')
          .update({ consecutive_failures: 0 })
          .eq('id', sub.id);
      }
    } catch (err: unknown) {
      const statusCode =
        err instanceof webPush.WebPushError ? err.statusCode : 0;

      if (statusCode === 404 || statusCode === 410) {
        // Subscription expired or unsubscribed - mark for cleanup
        expiredIds.push(sub.id);
      } else {
        // Transient failure - increment counter
        failedIds.push(sub.id);
        logger.debug('Push broadcaster: send failed', {
          subscriptionId: sub.id,
          statusCode,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  });

  await Promise.allSettled(sendPromises);

  // 6. Clean up expired subscriptions
  if (expiredIds.length > 0) {
    const { error: deleteError } = await supabase
      .from('push_subscriptions')
      .delete()
      .in('id', expiredIds);

    if (deleteError) {
      logger.error('Push broadcaster: failed to clean up expired subscriptions', deleteError);
    } else {
      logger.info('Push broadcaster: cleaned up expired subscriptions', {
        count: expiredIds.length,
      });
    }
  }

  // 7. Increment failure counters for transient failures
  for (const id of failedIds) {
    const currentFailures =
      subscriptions.find((s) => s.id === id)?.consecutive_failures ?? 0;
    const { error: updateError } = await supabase
      .from('push_subscriptions')
      .update({ consecutive_failures: currentFailures + 1 })
      .eq('id', id);

    if (updateError) {
      logger.debug('Push broadcaster: failed to increment failure counter', {
        subscriptionId: id,
        error: updateError.message,
      });
    }
  }

  logger.info('Push broadcaster: notifications sent', {
    eventId: event.id,
    eventType: event.event_type,
    severity,
    totalSubscriptions: subscriptions.length,
    sent: sentCount,
    expired: expiredIds.length,
    failed: failedIds.length,
  });
}
