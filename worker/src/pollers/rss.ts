/**
 * RSS Feed Poller for LiveStrikeMap.
 *
 * Polls configured RSS/Atom/JSON feeds every 10 minutes for conflict-
 * related news from the Middle East. Each feed is fetched independently
 * so one failure does not block others.
 *
 * Features:
 * - RSS and Atom XML parsing via rss-parser
 * - ReliefWeb JSON API support via native fetch
 * - Keyword filtering (primary + secondary match)
 * - Redis-based deduplication (tracks last 100 items per feed)
 * - ETag / Last-Modified conditional fetching to reduce bandwidth
 * - Per-feed error isolation
 */

import Parser from 'rss-parser';
import { logger } from '../lib/logger';
import { getRedisClient } from '../lib/redis';
import { detectEventTypeFromText } from '../utils/cameo-codes';
import { getRSSFeeds, matchesKeywordFilter } from '../config/rss-feeds';
import type { RSSFeedConfig } from '../config/rss-feeds';
import type { RawEvent } from '../processing';
import type { PollResult } from './index';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Redis key prefix for tracking seen items per feed */
const REDIS_KEY_PREFIX = 'rss:last_seen:';

/** Redis key prefix for conditional fetch headers (ETag / Last-Modified) */
const REDIS_HEADERS_PREFIX = 'rss:headers:';

/** Maximum number of seen item IDs to keep per feed */
const MAX_SEEN_ITEMS = 100;

/** HTTP request timeout in milliseconds */
const FETCH_TIMEOUT_MS = 15_000;

/** TTL for seen-items sets in Redis (7 days) */
const SEEN_ITEMS_TTL_SECONDS = 7 * 24 * 60 * 60;

// ---------------------------------------------------------------------------
// RSS parser instance (reused across polls)
// ---------------------------------------------------------------------------

const rssParser = new Parser({
  timeout: FETCH_TIMEOUT_MS,
  headers: {
    'User-Agent': 'LiveStrikeMap/1.0 (conflict-monitor; +https://github.com/livestrikemap)',
    Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*',
  },
});

// ---------------------------------------------------------------------------
// ReliefWeb JSON types
// ---------------------------------------------------------------------------

interface ReliefWebReport {
  id: number;
  fields: {
    title: string;
    body?: string;
    url_alias?: string;
    url?: string;
    date?: { created?: string; original?: string };
    source?: Array<{ name: string }>;
    country?: Array<{ name: string }>;
    primary_country?: { name: string };
  };
}

interface ReliefWebResponse {
  data: ReliefWebReport[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Build a unique item identifier from an RSS/Atom item.
 * Prefers guid, falls back to link, then title hash.
 */
function getItemId(item: Parser.Item): string {
  return item.guid || item.link || item.title || '';
}

/**
 * Build the combined text used for keyword matching.
 */
function getItemText(item: Parser.Item): string {
  const title = item.title || '';
  const snippet = item.contentSnippet || item.content || item.summary || '';
  return `${title}. ${snippet}`;
}

/**
 * Check if an item has already been seen (exists in Redis set).
 */
async function isItemSeen(feedKey: string, itemId: string): Promise<boolean> {
  try {
    const redis = getRedisClient();
    const result = await redis.sismember(feedKey, itemId);
    return result === 1;
  } catch {
    // If Redis is unavailable, treat as unseen (allow processing)
    logger.warn('Redis unavailable for dedup check, treating item as unseen', { feedKey });
    return false;
  }
}

/**
 * Mark an item as seen in Redis and trim the set to MAX_SEEN_ITEMS.
 */
async function markItemSeen(feedKey: string, itemId: string): Promise<void> {
  try {
    const redis = getRedisClient();
    await redis.sadd(feedKey, itemId);

    // Trim set if it grows beyond MAX_SEEN_ITEMS
    const size = await redis.scard(feedKey);
    if (size > MAX_SEEN_ITEMS) {
      // Redis sets are unordered; pop random excess members
      const excess = size - MAX_SEEN_ITEMS;
      for (let i = 0; i < excess; i++) {
        await redis.spop(feedKey);
      }
    }

    // Refresh TTL on each write
    await redis.expire(feedKey, SEEN_ITEMS_TTL_SECONDS);
  } catch {
    logger.warn('Redis unavailable for marking item seen', { feedKey });
  }
}

/**
 * Store conditional fetch headers (ETag / Last-Modified) in Redis.
 */
async function storeConditionalHeaders(
  feedUrl: string,
  etag: string | null,
  lastModified: string | null,
): Promise<void> {
  try {
    const redis = getRedisClient();
    const key = `${REDIS_HEADERS_PREFIX}${feedUrl}`;
    const headers: Record<string, string> = {};
    if (etag) headers.etag = etag;
    if (lastModified) headers.lastModified = lastModified;
    if (Object.keys(headers).length > 0) {
      await redis.set(key, JSON.stringify(headers), { ex: SEEN_ITEMS_TTL_SECONDS });
    }
  } catch {
    // Non-critical, just skip caching headers
  }
}

/**
 * Retrieve stored conditional fetch headers from Redis.
 */
async function getConditionalHeaders(
  feedUrl: string,
): Promise<{ etag?: string; lastModified?: string }> {
  try {
    const redis = getRedisClient();
    const key = `${REDIS_HEADERS_PREFIX}${feedUrl}`;
    const raw = await redis.get<string>(key);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // Non-critical
  }
  return {};
}

/**
 * Convert an RSS/Atom item into a RawEvent.
 */
function rssItemToRawEvent(item: Parser.Item, feedConfig: RSSFeedConfig): RawEvent {
  const text = getItemText(item);
  const publishDate = item.pubDate || item.isoDate;

  return {
    sourceType: 'rss',
    sourceId: `rss:${feedConfig.name.toLowerCase().replace(/\s+/g, '-')}:${getItemId(item)}`,
    title: item.title || 'Untitled',
    description: item.contentSnippet || item.content || item.summary || undefined,
    eventType: detectEventTypeFromText(text),
    occurredAt: publishDate ? new Date(publishDate) : new Date(),
    rawData: {
      feedName: feedConfig.name,
      feedUrl: feedConfig.url,
      itemLink: item.link,
      itemGuid: item.guid,
      reliability: feedConfig.reliability,
    },
  };
}

/**
 * Convert a ReliefWeb report into a RawEvent.
 */
function reliefWebToRawEvent(report: ReliefWebReport, feedConfig: RSSFeedConfig): RawEvent {
  const fields = report.fields;
  const title = fields.title || 'Untitled';
  const body = fields.body || '';
  const text = `${title}. ${body}`;
  const dateStr =
    fields.date?.original || fields.date?.created;
  const country = fields.primary_country?.name || fields.country?.[0]?.name;

  return {
    sourceType: 'rss',
    sourceId: `rss:reliefweb:${report.id}`,
    title,
    description: body.substring(0, 500) || undefined,
    locationName: country || undefined,
    eventType: detectEventTypeFromText(text),
    occurredAt: dateStr ? new Date(dateStr) : new Date(),
    rawData: {
      feedName: feedConfig.name,
      feedUrl: feedConfig.url,
      reliefWebId: report.id,
      sources: fields.source?.map((s) => s.name),
      countries: fields.country?.map((c) => c.name),
      reliability: feedConfig.reliability,
    },
  };
}

// ---------------------------------------------------------------------------
// Per-feed polling functions
// ---------------------------------------------------------------------------

/**
 * Poll a single RSS or Atom feed using rss-parser.
 * Applies conditional fetching via ETag/Last-Modified headers.
 */
async function pollRSSOrAtomFeed(feedConfig: RSSFeedConfig): Promise<RawEvent[]> {
  const feedKey = `${REDIS_KEY_PREFIX}${feedConfig.url}`;
  const events: RawEvent[] = [];

  // Retrieve stored conditional headers
  const cachedHeaders = await getConditionalHeaders(feedConfig.url);
  const requestHeaders: Record<string, string> = {};
  if (cachedHeaders.etag) {
    requestHeaders['If-None-Match'] = cachedHeaders.etag;
  }
  if (cachedHeaders.lastModified) {
    requestHeaders['If-Modified-Since'] = cachedHeaders.lastModified;
  }

  // Fetch with conditional headers via a raw fetch first if we have cached headers
  let feed: Parser.Output<Record<string, unknown>>;

  if (Object.keys(requestHeaders).length > 0) {
    // Conditional fetch: check 304 Not Modified
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(feedConfig.url, {
        headers: {
          ...requestHeaders,
          'User-Agent': 'LiveStrikeMap/1.0 (conflict-monitor)',
          Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*',
        },
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (response.status === 304) {
        logger.debug('RSS feed not modified (304)', { feed: feedConfig.name });
        return [];
      }

      if (response.status === 429) {
        logger.warn('RSS feed rate limited (429)', { feed: feedConfig.name });
        return [];
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      // Store new conditional headers
      const etag = response.headers.get('etag');
      const lastModified = response.headers.get('last-modified');
      await storeConditionalHeaders(feedConfig.url, etag, lastModified);

      // Parse XML response body
      const xml = await response.text();
      feed = await rssParser.parseString(xml);
    } catch (error) {
      clearTimeout(timeout);
      throw error;
    }
  } else {
    // No cached headers; use rss-parser's built-in fetch
    feed = await rssParser.parseURL(feedConfig.url);
  }

  const items = feed.items || [];
  logger.debug('RSS feed fetched', { feed: feedConfig.name, itemCount: items.length });

  for (const item of items) {
    const itemId = getItemId(item);
    if (!itemId) continue;

    // Skip already-seen items
    const seen = await isItemSeen(feedKey, itemId);
    if (seen) continue;

    // Apply keyword filter
    const text = getItemText(item);
    if (!matchesKeywordFilter(text, feedConfig.keywords)) continue;

    // Convert to RawEvent and collect
    events.push(rssItemToRawEvent(item, feedConfig));

    // Mark as seen
    await markItemSeen(feedKey, itemId);
  }

  return events;
}

/**
 * Poll the ReliefWeb JSON API.
 * This endpoint returns JSON, not RSS/Atom XML.
 */
async function pollReliefWebFeed(feedConfig: RSSFeedConfig): Promise<RawEvent[]> {
  const feedKey = `${REDIS_KEY_PREFIX}${feedConfig.url}`;
  const events: RawEvent[] = [];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(feedConfig.url, {
      headers: {
        'User-Agent': 'LiveStrikeMap/1.0 (conflict-monitor)',
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (response.status === 429) {
      logger.warn('ReliefWeb API rate limited (429)', { feed: feedConfig.name });
      return [];
    }

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data = (await response.json()) as ReliefWebResponse;
    const reports = data.data || [];

    logger.debug('ReliefWeb reports fetched', { feed: feedConfig.name, reportCount: reports.length });

    for (const report of reports) {
      const itemId = String(report.id);

      // Skip already-seen items
      const seen = await isItemSeen(feedKey, itemId);
      if (seen) continue;

      // Apply keyword filter to title + body
      const text = `${report.fields.title || ''}. ${report.fields.body || ''}`;
      if (!matchesKeywordFilter(text, feedConfig.keywords)) continue;

      // Convert to RawEvent and collect
      events.push(reliefWebToRawEvent(report, feedConfig));

      // Mark as seen
      await markItemSeen(feedKey, itemId);
    }
  } catch (error) {
    clearTimeout(timeout);
    throw error;
  }

  return events;
}

// ---------------------------------------------------------------------------
// Main poller
// ---------------------------------------------------------------------------

/**
 * Poll all configured RSS feeds and return matching conflict events.
 *
 * Each feed is polled independently. If one feed fails, the others
 * continue unaffected. Errors are collected and reported in the
 * PollResult.
 *
 * Called by the scheduler every 10 minutes.
 *
 * @returns PollResult with aggregate counts plus the RawEvent array
 */
export async function pollRSSFeeds(): Promise<{ result: PollResult; events: RawEvent[] }> {
  const startTime = Date.now();
  const feeds = getRSSFeeds();
  const allEvents: RawEvent[] = [];
  const errors: string[] = [];
  let totalFound = 0;

  logger.info('RSS poll starting', { feedCount: feeds.length });

  for (const feedConfig of feeds) {
    try {
      let events: RawEvent[];

      if (feedConfig.type === 'json') {
        events = await pollReliefWebFeed(feedConfig);
      } else {
        events = await pollRSSOrAtomFeed(feedConfig);
      }

      totalFound += events.length;
      allEvents.push(...events);

      logger.info('RSS feed polled', {
        feed: feedConfig.name,
        newEvents: events.length,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);
      errors.push(`${feedConfig.name}: ${message}`);
      logger.error(`RSS feed failed: ${feedConfig.name}`, error);
    }
  }

  const duration = Date.now() - startTime;

  logger.info('RSS poll complete', {
    totalFeeds: feeds.length,
    eventsFound: totalFound,
    errors: errors.length,
    durationMs: duration,
  });

  return {
    result: {
      source: 'rss',
      eventsFound: totalFound,
      eventsNew: totalFound,
      duration,
      errors,
    },
    events: allEvents,
  };
}
