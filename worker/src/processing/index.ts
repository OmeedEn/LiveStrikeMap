/**
 * Barrel export for the event processing pipeline.
 * Handles geocoding, deduplication, confidence scoring, and database insertion.
 *
 * Stubs replaced with real implementations in Task 3.5.
 * Claude NLP extraction stub remains for Task 5.3.
 */

import { logger } from '../lib/logger';

// ---------------------------------------------------------------------------
// Core types used by all pollers and the pipeline
// ---------------------------------------------------------------------------

/** Raw event from any poller before processing */
export interface RawEvent {
  sourceType: string;
  sourceId: string;
  title: string;
  description?: string;
  latitude?: number;
  longitude?: number;
  locationName?: string;
  eventType?: string;
  occurredAt: Date;
  rawData: Record<string, unknown>;
}

/** Processed event ready for database insertion */
export interface ProcessedEvent {
  sourceType: string;
  sourceId: string;
  title: string;
  description: string;
  latitude: number;
  longitude: number;
  locationName: string;
  eventType: string;
  confidenceScore: number;
  occurredAt: Date;
  isDuplicate: boolean;
}

// ---------------------------------------------------------------------------
// Re-export real implementations
// ---------------------------------------------------------------------------

/** Geocoder: 4-layer geocoding system (coordinates -> cache -> dictionary -> Nominatim) */
export { geocode, extractLocationFromText } from './geocoder';
export type { GeocodingResult } from './geocoder';

/** Deduplicator: 3-stage dedup (spatiotemporal -> text similarity -> semantic) */
export { checkDuplicate, incrementCorroboration, diceCoefficient } from './deduplicator';
export type { DeduplicationResult, DeduplicationCandidate } from './deduplicator';

/** Confidence: NATO Admiralty-adapted scoring */
export { calculateConfidence, assessTextQuality, isRecent, confidenceToLabel } from './confidence';

/** Pipeline: Full processing orchestrator */
export { processRawEvents } from './pipeline';
export type { PipelineResult } from './pipeline';

// ---------------------------------------------------------------------------
// Stub: Claude NLP extraction (to be implemented in Task 5.3)
// ---------------------------------------------------------------------------

/** Stub: Extract structured event data from text using Claude AI */
export async function extractWithClaude(_text: string): Promise<RawEvent | null> {
  logger.debug('Claude extraction stub called');
  return null;
}
