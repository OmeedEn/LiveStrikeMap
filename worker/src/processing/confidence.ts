/**
 * NATO Admiralty Code-adapted Confidence Scoring for LiveStrikeMap.
 *
 * Produces a 0.0-1.0 confidence score based on five weighted factors:
 *   1. Source reliability   (30%)
 *   2. Information quality  (25%)
 *   3. Corroboration        (25%, logarithmic)
 *   4. Recency              (10%)
 *   5. Geolocation precision(10%)
 *
 * Reference: DISCOVERY.md D31 — confidence score algorithm.
 */

// ---------------------------------------------------------------------------
// Source reliability scores (aligned with sources.ts config)
// ---------------------------------------------------------------------------

const SOURCE_RELIABILITY: Record<string, number> = {
  acled: 0.95,
  ucdp: 0.90,
  ioda: 0.85,
  cloudflare: 0.85,
  manual: 0.80,
  gdelt: 0.70,
  rss: 0.65,
  nasa_firms: 0.60,
  telegram: 0.50,
};

// ---------------------------------------------------------------------------
// Main scoring function
// ---------------------------------------------------------------------------

/**
 * Calculate a confidence score for a conflict event.
 *
 * @param sourceType       - Identifier of the data source (e.g. 'acled', 'gdelt')
 * @param corroborationCount - Number of independent sources confirming the event (>= 1)
 * @param hasCoordinates   - Whether the event has precise lat/lng coordinates
 * @param isRecent         - Whether the event occurred within the last 2 hours
 * @param textQuality      - 0.0-1.0 score based on description richness
 * @returns Confidence score between 0.0 and 1.0
 */
export function calculateConfidence(
  sourceType: string,
  corroborationCount: number,
  hasCoordinates: boolean,
  isRecent: boolean,
  textQuality: number,
): number {
  // 1. Source reliability (30% weight)
  const sourceScore = (SOURCE_RELIABILITY[sourceType] || 0.50) * 0.30;

  // 2. Information quality (25% weight)
  const qualityScore = textQuality * 0.25;

  // 3. Corroboration (25% weight, logarithmic scale for diminishing returns)
  //    log2(1+1)/3 = 0.33 for single source, log2(3+1)/3 = 0.67 for 3 sources, caps at 1.0
  const corrobScore = Math.min(Math.log2(corroborationCount + 1) / 3, 1) * 0.25;

  // 4. Recency (10% weight)
  //    Full 10% if within 2 hours, half if older
  const recencyScore = isRecent ? 0.10 : 0.05;

  // 5. Geolocation precision (10% weight)
  //    Full 10% if coordinates known, partial if only named location
  const geoScore = hasCoordinates ? 0.10 : 0.03;

  const total = sourceScore + qualityScore + corrobScore + recencyScore + geoScore;
  return parseFloat(Math.min(1, total).toFixed(4));
}

// ---------------------------------------------------------------------------
// Text quality assessment
// ---------------------------------------------------------------------------

/**
 * Assess the quality of event text based on length and detail.
 *
 * Returns a score from 0.0 to 1.0:
 *   - > 200 chars: 0.9 (detailed report)
 *   - > 100 chars: 0.7 (moderate detail)
 *   - > 50 chars:  0.5 (brief)
 *   - <= 50 chars: 0.3 (headline only)
 *   - empty:       0.1
 */
export function assessTextQuality(text: string | undefined | null): number {
  if (!text) return 0.1;
  const len = text.trim().length;
  if (len > 200) return 0.9;
  if (len > 100) return 0.7;
  if (len > 50) return 0.5;
  return 0.3;
}

// ---------------------------------------------------------------------------
// Recency check
// ---------------------------------------------------------------------------

/**
 * Check whether a timestamp is within the last N hours (default 2).
 */
export function isRecent(timestamp: Date | string, hoursThreshold: number = 2): boolean {
  const eventTime = typeof timestamp === 'string' ? new Date(timestamp) : timestamp;
  const now = new Date();
  const diffMs = now.getTime() - eventTime.getTime();
  return diffMs >= 0 && diffMs <= hoursThreshold * 60 * 60 * 1000;
}

// ---------------------------------------------------------------------------
// Confidence label derivation
// ---------------------------------------------------------------------------

/**
 * Map a numeric confidence score to a human-readable label.
 * Matches the confidence_label enum in the database schema.
 */
export function confidenceToLabel(score: number): 'confirmed' | 'high' | 'medium' | 'low' | 'unverified' {
  if (score >= 0.90) return 'confirmed';
  if (score >= 0.70) return 'high';
  if (score >= 0.50) return 'medium';
  if (score >= 0.30) return 'low';
  return 'unverified';
}
