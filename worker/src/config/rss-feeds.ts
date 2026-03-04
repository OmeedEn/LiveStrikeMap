/**
 * RSS feed configuration for the LiveStrikeMap RSS poller.
 *
 * Defines the feeds to poll, their types, reliability scores, and
 * keyword filters used to identify conflict-relevant articles.
 *
 * Matching rule: an item must contain at least ONE primary keyword
 * AND at least ONE secondary keyword (case-insensitive) in its
 * combined title + description text.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface RSSFeedConfig {
  /** Human-readable feed name (used as source in RawEvent) */
  name: string;
  /** Feed URL */
  url: string;
  /** Feed format: RSS XML, Atom XML, or JSON API */
  type: 'rss' | 'atom' | 'json';
  /** Additional keywords specific to this feed (merged with global list) */
  keywords: string[];
  /** Source reliability score 0-1 (used in confidence calculation) */
  reliability: number;
  /** Override default poll interval in minutes */
  pollInterval?: number;
}

// ---------------------------------------------------------------------------
// Keyword lists
// ---------------------------------------------------------------------------

/**
 * Primary keywords: military action terms.
 * At least one must appear in the item text.
 */
export const PRIMARY_KEYWORDS: string[] = [
  'missile',
  'drone',
  'strike',
  'attack',
  'airstrike',
  'interception',
  'intercept',
  'bombing',
  'rocket',
  'ballistic',
];

/**
 * Secondary keywords: geographic / actor terms.
 * At least one must appear alongside a primary keyword.
 */
export const SECONDARY_KEYWORDS: string[] = [
  'iran',
  'israel',
  'yemen',
  'houthi',
  'idf',
  'irgc',
  'hezbollah',
  'hamas',
  'military',
  'combat',
];

// ---------------------------------------------------------------------------
// Feed definitions
// ---------------------------------------------------------------------------

const RSS_FEEDS: RSSFeedConfig[] = [
  {
    name: 'Liveuamap',
    url: 'https://liveuamap.com/rss',
    type: 'rss',
    keywords: [],
    reliability: 0.7,
  },
  {
    name: 'ReliefWeb',
    url: 'https://api.reliefweb.int/v1/reports?appname=livestrikemap&filter[field]=country&filter[value][]=Iran&filter[value][]=Israel&filter[value][]=Yemen&preset=latest&limit=20',
    type: 'json',
    keywords: [],
    reliability: 0.8,
  },
  {
    name: 'BBC Middle East',
    url: 'http://feeds.bbci.co.uk/news/world/middle_east/rss.xml',
    type: 'rss',
    keywords: [],
    reliability: 0.85,
  },
  {
    name: 'Al Jazeera',
    url: 'https://www.aljazeera.com/xml/rss/all.xml',
    type: 'atom',
    keywords: [],
    reliability: 0.75,
  },
  {
    name: 'Reuters World',
    url: 'https://www.reutersagency.com/feed/?taxonomy=best-sectors&post_type=best',
    type: 'rss',
    keywords: [],
    reliability: 0.85,
  },
];

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

/**
 * Get all configured RSS feeds.
 */
export function getRSSFeeds(): RSSFeedConfig[] {
  return RSS_FEEDS;
}

/**
 * Check whether a text (title + description) matches the keyword filter.
 *
 * Rule: must contain at least 1 primary keyword AND at least 1 secondary keyword.
 * Matching is case-insensitive.
 *
 * @param text - Combined title and description text
 * @param extraKeywords - Per-feed extra keywords (currently unused but available for future feeds)
 * @returns true if the text matches the keyword filter
 */
export function matchesKeywordFilter(text: string, _extraKeywords: string[] = []): boolean {
  const lower = text.toLowerCase();

  const hasPrimary = PRIMARY_KEYWORDS.some((kw) => lower.includes(kw));
  if (!hasPrimary) return false;

  const hasSecondary = SECONDARY_KEYWORDS.some((kw) => lower.includes(kw));
  return hasSecondary;
}
