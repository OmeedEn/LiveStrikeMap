/**
 * Event Processing Pipeline Orchestrator for LiveStrikeMap.
 *
 * Coordinates the full event processing flow:
 *   0. NLP extraction via Claude Haiku (Telegram/RSS events only)
 *   1. Geocode raw events (4-layer system)
 *   2. Build processed event objects
 *   3. Deduplicate against existing events in the database
 *   4. Calculate NATO Admiralty-adapted confidence scores
 *   5. Insert new events into Supabase conflict_events table
 *
 * This is the main entry point called by pollers after fetching raw data.
 */

import { getSupabaseClient } from '../lib/supabase';
import { logger } from '../lib/logger';
import { geocode } from './geocoder';
import { checkDuplicate, incrementCorroboration } from './deduplicator';
import { calculateConfidence, assessTextQuality, isRecent } from './confidence';
import { extractEventData } from './nlp-extractor';
import { broadcastPushNotification } from '../jobs/push-broadcaster';
import type { RawEvent } from './index';
// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface PipelineResult {
  inserted: number;
  duplicates: number;
  failed: number;
  errors: string[];
}

/**
 * Event type union matching the database enum.
 * Kept local to avoid cross-project import issues between worker/ and src/.
 */
type EventType =
  | 'missile_strike'
  | 'drone_strike'
  | 'missile_launch'
  | 'drone_launch'
  | 'interception'
  | 'military_base'
  | 'troop_movement'
  | 'infrastructure_hit';

// ---------------------------------------------------------------------------
// Valid event types (matches database enum)
// ---------------------------------------------------------------------------

const VALID_EVENT_TYPES: Set<string> = new Set<string>([
  'missile_strike',
  'drone_strike',
  'missile_launch',
  'drone_launch',
  'interception',
  'military_base',
  'troop_movement',
  'infrastructure_hit',
]);

function normalizeEventType(eventType?: string): EventType {
  if (eventType && VALID_EVENT_TYPES.has(eventType)) {
    return eventType as EventType;
  }
  return 'missile_strike'; // safe default
}

// ---------------------------------------------------------------------------
// Insert helper
// ---------------------------------------------------------------------------

async function insertEvent(eventData: {
  event_type: EventType;
  location: string;
  location_name: string;
  country: string;
  description: string | null;
  weapon_type: string | null;
  source_id: string | null;
  source_name: string;
  source_url: string | null;
  confidence_score: number;
  casualties_reported: number | null;
  is_confirmed: boolean;
  corroboration_count: number;
  raw_data: Record<string, unknown> | null;
  event_timestamp: string;
}): Promise<void> {
  const supabase = getSupabaseClient();

  const { error } = await supabase.from('conflict_events').insert(eventData);

  if (error) {
    throw new Error(`Supabase insert failed: ${error.message}`);
  }
}

// ---------------------------------------------------------------------------
// Pipeline orchestrator
// ---------------------------------------------------------------------------

/**
 * Process an array of raw events through the full pipeline.
 *
 * For each raw event:
 *   1. Geocode to lat/lng (skip if un-geocodable)
 *   2. Check for duplicates in the database
 *   3. If duplicate, increment corroboration count on existing event
 *   4. If new, calculate confidence score and insert
 *
 * @returns Summary of inserted, duplicate, and failed event counts.
 */
export async function processRawEvents(rawEvents: RawEvent[]): Promise<PipelineResult> {
  const result: PipelineResult = {
    inserted: 0,
    duplicates: 0,
    failed: 0,
    errors: [],
  };

  if (!rawEvents || rawEvents.length === 0) {
    return result;
  }

  logger.info('Pipeline processing batch', { count: rawEvents.length });

  for (const raw of rawEvents) {
    try {
      // ------------------------------------------------------------------
      // Step 0: NLP Extraction (Telegram, RSS only)
      // ------------------------------------------------------------------
      // Events from ACLED/FIRMS already have eventType and coordinates.
      // Telegram and RSS events have only rawText and need Claude to
      // extract structured data (eventType, location, description).
      const needsNlp =
        !raw.eventType &&
        raw.latitude === undefined &&
        raw.longitude === undefined &&
        (raw.sourceType === 'telegram' || raw.sourceType === 'rss');

      if (needsNlp) {
        const textForNlp = raw.description || raw.title || '';
        try {
          const extracted = await extractEventData(textForNlp, raw.sourceType);

          if (!extracted) {
            // Not a conflict event or extraction failed -- skip this event
            logger.debug('NLP extraction filtered event', {
              sourceId: raw.sourceId,
              reason: 'not a conflict event or extraction failed',
            });
            result.failed++;
            result.errors.push(`NLP filtered: ${raw.sourceId}`);
            continue;
          }

          // Populate the RawEvent with extracted data
          raw.eventType = extracted.eventType;
          raw.locationName = raw.locationName || extracted.location;
          raw.description = extracted.description;
          raw.rawData = {
            ...raw.rawData,
            nlpCountry: extracted.country,
            nlpConfidence: extracted.confidence,
            nlpWeaponType: extracted.weaponType,
            nlpCasualties: extracted.casualties,
            nlpTimestamp: extracted.timestamp,
          };
        } catch (nlpError) {
          // Claude API failure should not crash the pipeline
          logger.error('NLP extraction error, skipping enrichment', nlpError, {
            sourceId: raw.sourceId,
          });
          // Continue without NLP data -- geocoder may still work from title
        }
      }

      // ------------------------------------------------------------------
      // Step 1: Geocode
      // ------------------------------------------------------------------
      const geo = await geocode(raw);
      if (!geo) {
        result.failed++;
        const snippet = (raw.title || raw.description || '').substring(0, 60);
        result.errors.push(`Geocode failed: ${snippet}`);
        continue;
      }

      // ------------------------------------------------------------------
      // Step 2: Build deduplication candidate
      // ------------------------------------------------------------------
      const eventType = normalizeEventType(raw.eventType);
      const description = raw.description || raw.title || null;
      const weaponType = (raw.rawData?.weaponType as string) || null;
      const sourceUrl = (raw.rawData?.sourceUrl as string) || (raw.rawData?.url as string) || null;
      const casualties = (raw.rawData?.fatalities as number) || null;

      const candidate = {
        latitude: geo.latitude,
        longitude: geo.longitude,
        timestamp: raw.occurredAt,
        description: description || undefined,
        eventType,
        weaponType: weaponType || undefined,
      };

      // ------------------------------------------------------------------
      // Step 3: Deduplicate
      // ------------------------------------------------------------------
      const dedup = await checkDuplicate(candidate);

      if (dedup.action === 'merge' && dedup.existingEventId) {
        await incrementCorroboration(dedup.existingEventId);
        result.duplicates++;
        logger.debug('Event merged with existing', {
          existingId: dedup.existingEventId,
          similarity: dedup.similarity.toFixed(2),
          sourceId: raw.sourceId,
        });
        continue;
      }

      // ------------------------------------------------------------------
      // Step 4: Calculate confidence
      // ------------------------------------------------------------------
      const confidence = calculateConfidence(
        raw.sourceType,
        1,    // new event starts with corroboration = 1
        true, // has coordinates (we just geocoded)
        isRecent(raw.occurredAt),
        assessTextQuality(description),
      );

      // ------------------------------------------------------------------
      // Step 5: Insert into Supabase
      // ------------------------------------------------------------------
      await insertEvent({
        event_type: eventType,
        location: `SRID=4326;POINT(${geo.longitude} ${geo.latitude})`,
        location_name: geo.locationName,
        country: geo.country,
        description,
        weapon_type: weaponType,
        source_id: raw.sourceId || null,
        source_name: raw.sourceType,
        source_url: sourceUrl,
        confidence_score: confidence,
        casualties_reported: casualties,
        is_confirmed: confidence >= 0.9,
        corroboration_count: 1,
        raw_data: raw.rawData || null,
        event_timestamp: raw.occurredAt.toISOString(),
      });

      result.inserted++;
      logger.debug('Event inserted', {
        sourceId: raw.sourceId,
        location: geo.locationName,
        confidence: confidence.toFixed(4),
        eventType,
      });

      // ------------------------------------------------------------------
      // Step 6: Push notification for high-confidence critical/high events
      // ------------------------------------------------------------------
      if (confidence > 0.7) {
        broadcastPushNotification({
          id: raw.sourceId || `${eventType}-${Date.now()}`,
          event_type: eventType,
          location_name: geo.locationName,
          country: geo.country,
          description,
          confidence_score: confidence,
          latitude: geo.latitude,
          longitude: geo.longitude,
        }).catch((pushErr) => {
          // Push notification failure should not affect the pipeline
          logger.error('Push notification broadcast failed', pushErr, {
            sourceId: raw.sourceId,
          });
        });
      }
    } catch (error) {
      result.failed++;
      const msg = error instanceof Error ? error.message : String(error);
      result.errors.push(msg);
      logger.error('Pipeline event processing error', error, {
        sourceId: raw.sourceId,
      });
    }
  }

  logger.info('Pipeline batch complete', {
    inserted: result.inserted,
    duplicates: result.duplicates,
    failed: result.failed,
    errorCount: result.errors.length,
  });

  return result;
}
