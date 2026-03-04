/**
 * 3-Stage Event Deduplication for LiveStrikeMap.
 *
 * Stage 1: Spatiotemporal window -- PostGIS ST_DWithin + timestamp range.
 * Stage 2: Text similarity -- Dice coefficient on event descriptions.
 * Stage 3: Semantic verification -- event type and weapon type matching.
 *
 * When a duplicate is detected, the existing event's corroboration_count
 * is incremented to reflect multi-source confirmation.
 */

import { getSupabaseClient } from '../lib/supabase';
import { logger } from '../lib/logger';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DeduplicationResult {
  isDuplicate: boolean;
  existingEventId?: string;
  similarity: number;
  action: 'new' | 'merge' | 'skip';
}

/** Subset of a processed event needed for deduplication */
export interface DeduplicationCandidate {
  latitude: number;
  longitude: number;
  timestamp: Date;
  description?: string;
  eventType?: string;
  weaponType?: string;
}

/** Row shape returned from the nearby-events query */
interface NearbyEvent {
  id: string;
  description: string | null;
  event_type: string;
  weapon_type: string | null;
  event_timestamp: string;
}

// ---------------------------------------------------------------------------
// Stage 1: Spatiotemporal window query
// ---------------------------------------------------------------------------

/**
 * Find conflict events within a given radius (km) and time window (hours)
 * of the candidate event using PostGIS geography functions.
 */
async function findNearbyEvents(
  lat: number,
  lng: number,
  timestamp: Date,
  radiusKm: number,
  windowHours: number,
): Promise<NearbyEvent[]> {
  try {
    const supabase = getSupabaseClient();
    const radiusMeters = radiusKm * 1000;

    const windowStart = new Date(timestamp.getTime() - windowHours * 60 * 60 * 1000).toISOString();
    const windowEnd = new Date(timestamp.getTime() + windowHours * 60 * 60 * 1000).toISOString();

    // Use Supabase RPC to call a PostGIS query.
    // If the RPC function is not available, fall back to a bounding-box approximation.
    const { data, error } = await supabase.rpc('find_nearby_events', {
      lng,
      lat,
      radius_meters: radiusMeters,
      time_start: windowStart,
      time_end: windowEnd,
      max_results: 10,
    });

    if (error) {
      // Fallback: bounding-box approximation using lat/lng columns
      logger.debug('RPC find_nearby_events unavailable, using bounding-box fallback', {
        error: error.message,
      });
      return await findNearbyEventsFallback(lat, lng, radiusKm, windowStart, windowEnd);
    }

    return (data as NearbyEvent[]) || [];
  } catch (err) {
    logger.warn('Error in findNearbyEvents', {
      error: err instanceof Error ? err.message : String(err),
    });
    return [];
  }
}

/**
 * Bounding-box fallback when the PostGIS RPC function is not available.
 * Uses simple lat/lng range filtering.
 */
async function findNearbyEventsFallback(
  lat: number,
  lng: number,
  radiusKm: number,
  windowStart: string,
  windowEnd: string,
): Promise<NearbyEvent[]> {
  try {
    const supabase = getSupabaseClient();

    // Approximate degrees per km at the given latitude
    const latDelta = radiusKm / 111.0;
    const lngDelta = radiusKm / (111.0 * Math.cos((lat * Math.PI) / 180));

    const { data, error } = await supabase
      .from('conflict_events')
      .select('id, description, event_type, weapon_type, event_timestamp')
      .gte('latitude', lat - latDelta)
      .lte('latitude', lat + latDelta)
      .gte('longitude', lng - lngDelta)
      .lte('longitude', lng + lngDelta)
      .gte('event_timestamp', windowStart)
      .lte('event_timestamp', windowEnd)
      .order('event_timestamp', { ascending: false })
      .limit(10);

    if (error) {
      logger.warn('Bounding-box fallback query failed', { error: error.message });
      return [];
    }

    return (data as NearbyEvent[]) || [];
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Stage 2: Text similarity (Dice coefficient)
// ---------------------------------------------------------------------------

/**
 * Compute bigrams (character pairs) for a string.
 */
function getBigrams(text: string): Set<string> {
  const bigrams = new Set<string>();
  const normalised = text.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
  for (let i = 0; i < normalised.length - 1; i++) {
    bigrams.add(normalised.substring(i, i + 2));
  }
  return bigrams;
}

/**
 * Dice's coefficient: 2 * |intersection| / (|A| + |B|).
 * Returns a value between 0.0 (no overlap) and 1.0 (identical bigram sets).
 */
export function diceCoefficient(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;

  const bigramsA = getBigrams(a);
  const bigramsB = getBigrams(b);

  if (bigramsA.size === 0 || bigramsB.size === 0) return 0;

  let intersection = 0;
  for (const bigram of bigramsA) {
    if (bigramsB.has(bigram)) {
      intersection++;
    }
  }

  return (2 * intersection) / (bigramsA.size + bigramsB.size);
}

// ---------------------------------------------------------------------------
// Corroboration update
// ---------------------------------------------------------------------------

/**
 * Increment the corroboration_count of an existing event and recalculate
 * its confidence score with the new corroboration.
 */
export async function incrementCorroboration(eventId: string): Promise<void> {
  try {
    const supabase = getSupabaseClient();

    // Fetch current corroboration count and confidence
    const { data: existing, error: fetchError } = await supabase
      .from('conflict_events')
      .select('corroboration_count, confidence_score')
      .eq('id', eventId)
      .single();

    if (fetchError || !existing) {
      logger.warn('Failed to fetch event for corroboration update', { eventId });
      return;
    }

    const newCount = (existing.corroboration_count || 1) + 1;

    // Boost confidence slightly with each corroboration (diminishing returns)
    const boost = Math.min(0.05, 0.02 * Math.log2(newCount));
    const newConfidence = Math.min(1.0, (existing.confidence_score || 0.5) + boost);

    const { error: updateError } = await supabase
      .from('conflict_events')
      .update({
        corroboration_count: newCount,
        confidence_score: parseFloat(newConfidence.toFixed(4)),
      })
      .eq('id', eventId);

    if (updateError) {
      logger.warn('Failed to increment corroboration', { eventId, error: updateError.message });
    } else {
      logger.debug('Corroboration incremented', { eventId, newCount, newConfidence: newConfidence.toFixed(4) });
    }
  } catch (err) {
    logger.warn('Error incrementing corroboration', {
      eventId,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

// ---------------------------------------------------------------------------
// Main deduplication check
// ---------------------------------------------------------------------------

/**
 * Check whether a candidate event is a duplicate of an existing event.
 *
 * Returns a DeduplicationResult indicating whether to insert ('new'),
 * merge with an existing event ('merge'), or skip.
 */
export async function checkDuplicate(candidate: DeduplicationCandidate): Promise<DeduplicationResult> {
  // Stage 1: Spatiotemporal window (10 km, 2 hours)
  const nearby = await findNearbyEvents(
    candidate.latitude,
    candidate.longitude,
    candidate.timestamp,
    10,  // 10 km radius
    2,   // 2 hour window
  );

  if (nearby.length === 0) {
    return { isDuplicate: false, similarity: 0, action: 'new' };
  }

  // Stage 2 + 3: Compare each nearby event
  for (const existing of nearby) {
    // Stage 2: Text similarity via Dice coefficient
    const textSim = diceCoefficient(
      candidate.description || '',
      existing.description || '',
    );

    // Stage 3: Semantic verification
    const typeSim = candidate.eventType === existing.event_type ? 0.3 : 0;
    const weaponSim = candidate.weaponType === existing.weapon_type ? 0.1 : 0;

    // Weighted total: text = 60%, event type = 30%, weapon = 10%
    const totalSim = textSim * 0.6 + typeSim + weaponSim;

    if (totalSim >= 0.8) {
      // High-confidence duplicate: auto-merge
      return {
        isDuplicate: true,
        existingEventId: existing.id,
        similarity: totalSim,
        action: 'merge',
      };
    }

    if (totalSim >= 0.5) {
      // Moderate similarity: still merge but lower confidence
      return {
        isDuplicate: true,
        existingEventId: existing.id,
        similarity: totalSim,
        action: 'merge',
      };
    }
  }

  // No sufficiently similar events found
  return { isDuplicate: false, similarity: 0, action: 'new' };
}
