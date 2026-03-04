/**
 * Telegram OSINT channel configuration for LiveStrikeMap.
 *
 * Defines the public Telegram channels to monitor for conflict events.
 * Channels can be overridden via the TELEGRAM_CHANNELS environment variable
 * (comma-separated usernames without the @ prefix).
 *
 * Each channel has:
 * - username: Telegram channel handle (without @)
 * - name: Human-readable label
 * - keywords: Terms for relevance filtering of messages
 * - reliability: 0.0-1.0 score reflecting source trustworthiness
 */

export interface TelegramChannel {
  /** Telegram channel username (without @ prefix) */
  username: string;
  /** Human-readable channel name */
  name: string;
  /** Keywords for relevance filtering */
  keywords: string[];
  /** Reliability score 0.0-1.0 for confidence calculations */
  reliability: number;
}

/**
 * Default OSINT channels focused on Middle East / Iran-Israel-Yemen conflict.
 */
const DEFAULT_CHANNELS: TelegramChannel[] = [
  {
    username: 'intel_sky',
    name: 'Intel Sky',
    keywords: [
      'military', 'aviation', 'aircraft', 'flight', 'airspace',
      'drone', 'UAV', 'fighter', 'bomber', 'tanker', 'AWACS',
      'missile', 'strike', 'intercept', 'launch',
    ],
    reliability: 0.65,
  },
  {
    username: 'inikiodaily',
    name: 'Inikiodaily',
    keywords: [
      'Iran', 'IRGC', 'Tehran', 'missile', 'drone', 'attack',
      'strike', 'military', 'nuclear', 'enrichment', 'proxy',
      'Hezbollah', 'militia', 'ballistic', 'cruise',
    ],
    reliability: 0.55,
  },
  {
    username: 'CalibreObscura',
    name: 'Calibre Obscura',
    keywords: [
      'weapon', 'arms', 'equipment', 'military', 'munition',
      'artillery', 'armor', 'vehicle', 'rifle', 'missile',
      'rocket', 'launcher', 'ordnance', 'calibre',
    ],
    reliability: 0.70,
  },
  {
    username: 'IranIntl_En',
    name: 'Iran International English',
    keywords: [
      'Iran', 'IRGC', 'nuclear', 'sanctions', 'protest',
      'missile', 'drone', 'military', 'attack', 'strike',
      'Israel', 'proxy', 'enrichment', 'centrifuge',
    ],
    reliability: 0.60,
  },
  {
    username: 'AuroraIntel',
    name: 'Aurora Intel',
    keywords: [
      'military', 'aviation', 'NOTAM', 'TFR', 'airspace',
      'exercise', 'deployment', 'carrier', 'fleet', 'base',
      'scramble', 'intercept', 'surveillance', 'reconnaissance',
    ],
    reliability: 0.65,
  },
];

/**
 * Get the list of Telegram channels to monitor.
 *
 * If TELEGRAM_CHANNELS env var is set (comma-separated usernames),
 * filters the default list to only include those channels.
 * Otherwise returns the full default list.
 */
export function getTelegramChannels(): TelegramChannel[] {
  const envChannels = process.env.TELEGRAM_CHANNELS;

  if (!envChannels || envChannels.trim() === '') {
    return DEFAULT_CHANNELS;
  }

  const requestedUsernames = envChannels
    .split(',')
    .map((ch) => ch.trim().replace(/^@/, ''))
    .filter((ch) => ch.length > 0);

  if (requestedUsernames.length === 0) {
    return DEFAULT_CHANNELS;
  }

  // Return matching default channels, plus any custom channels not in defaults
  const matched: TelegramChannel[] = [];
  const defaultMap = new Map(DEFAULT_CHANNELS.map((ch) => [ch.username.toLowerCase(), ch]));

  for (const username of requestedUsernames) {
    const existing = defaultMap.get(username.toLowerCase());
    if (existing) {
      matched.push(existing);
    } else {
      // Custom channel not in defaults -- add with generic config
      matched.push({
        username,
        name: username,
        keywords: [],
        reliability: 0.50,
      });
    }
  }

  return matched;
}

/**
 * Get a channel config by username (case-insensitive).
 */
export function getChannelByUsername(username: string): TelegramChannel | undefined {
  const channels = getTelegramChannels();
  const normalized = username.toLowerCase().replace(/^@/, '');
  return channels.find((ch) => ch.username.toLowerCase() === normalized);
}
