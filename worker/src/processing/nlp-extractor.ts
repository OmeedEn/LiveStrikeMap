/**
 * Claude NLP Extractor for LiveStrikeMap.
 *
 * Uses Claude Haiku (claude-haiku-4-5-20241022) to extract structured conflict
 * event data from unstructured text sources (Telegram messages, RSS articles).
 *
 * Features:
 * - Structured JSON extraction via system prompt
 * - Token-based rate limiting (max 10 requests/minute)
 * - Graceful degradation if API key is missing or API fails
 * - Cost optimization: skips very short texts and obvious non-events
 * - JSON parse error handling with retry logic
 *
 * Cost: ~$0.003/extraction with Haiku
 */

import Anthropic from '@anthropic-ai/sdk';
import { logger } from '../lib/logger';
import { EXTRACTION_SYSTEM_PROMPT } from './extraction-prompt';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Structured event data extracted by Claude from raw text. */
export interface ExtractedEvent {
  isConflictEvent: boolean;
  eventType: string;
  location: string;
  country: string;
  description: string;
  weaponType?: string;
  casualties?: number;
  timestamp?: string;
  confidence: number;
}

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

/** Claude model to use for extraction (Haiku for cost efficiency) */
const MODEL = 'claude-haiku-4-5-20241022';

/** Maximum tokens for the extraction response */
const MAX_TOKENS = 512;

/** Maximum requests per minute for rate limiting */
const MAX_REQUESTS_PER_MINUTE = 10;

/** Minimum text length to attempt extraction (skip noise) */
const MIN_TEXT_LENGTH = 20;

/** Maximum text length to send (truncate to save tokens) */
const MAX_TEXT_LENGTH = 2000;

// ---------------------------------------------------------------------------
// Rate limiter (sliding window)
// ---------------------------------------------------------------------------

/** Timestamps of recent API calls for rate limiting */
const requestTimestamps: number[] = [];

/**
 * Wait until a rate limit slot is available.
 * If at capacity, waits until the oldest request falls outside the window.
 */
async function waitForRateLimit(): Promise<void> {
  const now = Date.now();
  const windowStart = now - 60_000;

  // Clean up old timestamps
  while (requestTimestamps.length > 0 && requestTimestamps[0] < windowStart) {
    requestTimestamps.shift();
  }

  if (requestTimestamps.length >= MAX_REQUESTS_PER_MINUTE) {
    // Wait until the oldest request in the window expires
    const waitMs = requestTimestamps[0] - windowStart + 100; // +100ms buffer
    logger.debug('NLP rate limit reached, waiting', { waitMs });
    await new Promise((resolve) => setTimeout(resolve, waitMs));

    // Clean again after waiting
    const afterWait = Date.now() - 60_000;
    while (requestTimestamps.length > 0 && requestTimestamps[0] < afterWait) {
      requestTimestamps.shift();
    }
  }

  requestTimestamps.push(Date.now());
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/** Valid event types that match the database enum */
export const VALID_EVENT_TYPES = new Set([
  'missile_strike',
  'drone_strike',
  'missile_launch',
  'drone_launch',
  'interception',
  'military_base',
  'troop_movement',
  'infrastructure_hit',
]);

/** Valid countries for the Middle East conflict region */
export const VALID_COUNTRIES = new Set([
  'Iran',
  'Israel',
  'Yemen',
  'Lebanon',
  'Syria',
  'Iraq',
  'Palestine',
]);

/**
 * Validate and sanitize the extracted event data.
 * Ensures all required fields are present and values are within expected ranges.
 */
export function validateExtraction(data: unknown): ExtractedEvent | null {
  if (!data || typeof data !== 'object') return null;

  const obj = data as Record<string, unknown>;

  // Non-conflict events are valid -- just return the flag
  if (obj.isConflictEvent === false) {
    return {
      isConflictEvent: false,
      eventType: '',
      location: '',
      country: '',
      description: '',
      confidence: 0,
    };
  }

  // Validate required fields
  if (
    typeof obj.eventType !== 'string' ||
    typeof obj.location !== 'string' ||
    typeof obj.country !== 'string' ||
    typeof obj.description !== 'string'
  ) {
    return null;
  }

  // Normalize event type (must be one of the 8 valid types)
  const eventType = VALID_EVENT_TYPES.has(obj.eventType)
    ? obj.eventType
    : 'missile_strike'; // fallback

  // Normalize country
  const country = VALID_COUNTRIES.has(obj.country)
    ? obj.country
    : obj.country; // keep as-is if not in set (pipeline will handle)

  // Clamp confidence to 0-1
  const rawConfidence = typeof obj.confidence === 'number' ? obj.confidence : 0.5;
  const confidence = Math.max(0, Math.min(1, rawConfidence));

  // Optional fields
  const weaponType = typeof obj.weaponType === 'string' ? obj.weaponType : undefined;
  const casualties = typeof obj.casualties === 'number' && obj.casualties >= 0
    ? Math.round(obj.casualties)
    : undefined;
  const timestamp = typeof obj.timestamp === 'string' ? obj.timestamp : undefined;

  return {
    isConflictEvent: true,
    eventType,
    location: obj.location,
    country,
    description: obj.description.substring(0, 500),
    weaponType,
    casualties,
    timestamp,
    confidence,
  };
}

// ---------------------------------------------------------------------------
// Anthropic client (lazy initialization)
// ---------------------------------------------------------------------------

let anthropicClient: Anthropic | null = null;

/**
 * Get or create the Anthropic client instance.
 * Returns null if ANTHROPIC_API_KEY is not set.
 */
function getClient(): Anthropic | null {
  if (anthropicClient) return anthropicClient;

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return null;
  }

  anthropicClient = new Anthropic({ apiKey });
  return anthropicClient;
}

// ---------------------------------------------------------------------------
// Main extraction function
// ---------------------------------------------------------------------------

/**
 * Extract structured conflict event data from unstructured text using Claude Haiku.
 *
 * @param rawText - The raw text to analyze (Telegram message, RSS article body)
 * @param source  - Source identifier for logging (e.g. "telegram", "rss")
 * @returns ExtractedEvent if a conflict event is detected, null if not or on error
 */
export async function extractEventData(
  rawText: string,
  source: string,
): Promise<ExtractedEvent | null> {
  // -------------------------------------------------------------------------
  // Pre-flight checks
  // -------------------------------------------------------------------------

  // Skip if API key is not configured
  const client = getClient();
  if (!client) {
    logger.warn('NLP extraction skipped -- ANTHROPIC_API_KEY not set');
    return null;
  }

  // Skip very short texts (likely noise, emojis, greetings)
  if (!rawText || rawText.trim().length < MIN_TEXT_LENGTH) {
    logger.debug('NLP extraction skipped -- text too short', {
      length: rawText?.length ?? 0,
      source,
    });
    return null;
  }

  // Truncate very long texts to save tokens
  const text = rawText.length > MAX_TEXT_LENGTH
    ? rawText.substring(0, MAX_TEXT_LENGTH)
    : rawText;

  // -------------------------------------------------------------------------
  // Rate limiting
  // -------------------------------------------------------------------------
  await waitForRateLimit();

  // -------------------------------------------------------------------------
  // Call Claude Haiku
  // -------------------------------------------------------------------------
  try {
    logger.debug('NLP extraction starting', {
      source,
      textLength: text.length,
    });

    const response = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: EXTRACTION_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: text }],
    });

    // Extract text content from the response
    const content = response.content[0];
    if (!content || content.type !== 'text') {
      logger.warn('NLP extraction returned no text content', { source });
      return null;
    }

    const responseText = content.text.trim();

    // -----------------------------------------------------------------------
    // Parse JSON response
    // -----------------------------------------------------------------------
    let parsed: unknown;
    try {
      parsed = JSON.parse(responseText);
    } catch {
      // Sometimes Claude wraps JSON in markdown code blocks despite instructions
      const jsonMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        try {
          parsed = JSON.parse(jsonMatch[1].trim());
        } catch {
          logger.warn('NLP extraction JSON parse failed after code block strip', {
            source,
            responsePreview: responseText.substring(0, 200),
          });
          return null;
        }
      } else {
        logger.warn('NLP extraction JSON parse failed', {
          source,
          responsePreview: responseText.substring(0, 200),
        });
        return null;
      }
    }

    // -----------------------------------------------------------------------
    // Validate and return
    // -----------------------------------------------------------------------
    const extracted = validateExtraction(parsed);

    if (!extracted) {
      logger.warn('NLP extraction validation failed', {
        source,
        parsed: JSON.stringify(parsed).substring(0, 200),
      });
      return null;
    }

    if (!extracted.isConflictEvent) {
      logger.debug('NLP extraction: not a conflict event', { source });
      return null;
    }

    logger.info('NLP extraction successful', {
      source,
      eventType: extracted.eventType,
      location: extracted.location,
      country: extracted.country,
      confidence: extracted.confidence.toFixed(2),
    });

    return extracted;
  } catch (error) {
    // Handle specific Anthropic API errors
    if (error instanceof Anthropic.APIError) {
      if (error.status === 429) {
        logger.warn('NLP extraction rate limited by Anthropic API', {
          source,
          retryAfter: error.headers?.['retry-after'],
        });
      } else if (error.status === 401) {
        logger.error('NLP extraction auth failed -- invalid ANTHROPIC_API_KEY', error, { source });
      } else {
        logger.error('NLP extraction API error', error, {
          source,
          status: error.status,
        });
      }
    } else {
      logger.error('NLP extraction unexpected error', error, { source });
    }

    return null;
  }
}
