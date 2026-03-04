/**
 * Telegram OSINT Channel Monitor for LiveStrikeMap.
 *
 * Uses GramJS to connect to Telegram and listen for new messages
 * in configured public OSINT channels. Unlike the cron-based pollers
 * (GDELT, ACLED, NASA FIRMS), this is a persistent real-time listener.
 *
 * Features:
 * - Real-time NewMessage event handling on configured channels
 * - Message text + media caption extraction
 * - Forwarded message source tracking
 * - Redis-backed deduplication of processed message IDs
 * - Automatic reconnection on disconnect
 * - Graceful startup with recent message backfill
 *
 * Requires env vars: TELEGRAM_API_ID, TELEGRAM_API_HASH, TELEGRAM_SESSION
 * Optional env var: TELEGRAM_CHANNELS (comma-separated, overrides defaults)
 */

import { TelegramClient, Api } from 'telegram';
import { NewMessage, NewMessageEvent } from 'telegram/events';
import { logger } from '../lib/logger';
import { getRedisClient } from '../lib/redis';
import { getSession, getTelegramCredentials } from '../utils/telegram-session';
import { getTelegramChannels, getChannelByUsername } from '../config/telegram-channels';
import type { TelegramChannel } from '../config/telegram-channels';
import { RawEvent } from '../processing';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Redis key prefix for tracking processed Telegram message IDs */
const REDIS_KEY_PREFIX = 'tg:processed:';

/** TTL for processed message IDs in Redis (7 days in seconds) */
const REDIS_TTL_SECONDS = 7 * 24 * 60 * 60;

/** Number of recent messages to fetch per channel on startup (backfill) */
const BACKFILL_LIMIT = 20;

/** Delay between reconnect attempts in ms */
const RECONNECT_DELAY_MS = 5_000;

/** Maximum reconnect attempts before giving up */
const MAX_RECONNECT_ATTEMPTS = 10;

/** Connection timeout in ms */
const CONNECTION_TIMEOUT_MS = 30_000;

// ---------------------------------------------------------------------------
// Module state
// ---------------------------------------------------------------------------

let client: TelegramClient | null = null;
let isRunning = false;
let reconnectAttempts = 0;

/**
 * Callback that receives processed RawEvents from the monitor.
 * Set via setEventCallback() before starting the monitor.
 */
let eventCallback: ((events: RawEvent[]) => Promise<void>) | null = null;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Build a Redis key for a processed message ID.
 */
function redisKey(channelUsername: string, messageId: number): string {
  return `${REDIS_KEY_PREFIX}${channelUsername}:${messageId}`;
}

/**
 * Check if a message has already been processed (exists in Redis).
 */
async function isMessageProcessed(channelUsername: string, messageId: number): Promise<boolean> {
  try {
    const redis = getRedisClient();
    const result = await redis.get<string>(redisKey(channelUsername, messageId));
    return result !== null;
  } catch (error) {
    logger.error('Redis check failed for Telegram message', error, {
      channel: channelUsername,
      messageId,
    });
    // On Redis failure, process the message (better duplicate than missed)
    return false;
  }
}

/**
 * Mark a message as processed in Redis with TTL.
 */
async function markMessageProcessed(channelUsername: string, messageId: number): Promise<void> {
  try {
    const redis = getRedisClient();
    await redis.set(redisKey(channelUsername, messageId), '1', { ex: REDIS_TTL_SECONDS });
  } catch (error) {
    logger.error('Redis set failed for Telegram message', error, {
      channel: channelUsername,
      messageId,
    });
  }
}

/**
 * Extract the text content from a Telegram message.
 * Handles both regular text messages and media captions.
 */
function extractMessageText(message: Api.Message): string {
  // message.message is the text content in GramJS
  const text = message.message || '';
  // For media messages, there may be a separate text in message.message
  // GramJS stores both text and caption in message.message
  return text;
}

/**
 * Extract forwarded message metadata if the message was forwarded.
 */
function extractForwardInfo(message: Api.Message): Record<string, unknown> | null {
  const fwdFrom = message.fwdFrom;
  if (!fwdFrom) return null;

  const info: Record<string, unknown> = {};

  if (fwdFrom.fromId) {
    info.forwardedFromId = fwdFrom.fromId.toString();
  }
  if (fwdFrom.fromName) {
    info.forwardedFromName = fwdFrom.fromName;
  }
  if (fwdFrom.date) {
    info.forwardedDate = new Date(fwdFrom.date * 1000).toISOString();
  }
  if (fwdFrom.channelPost) {
    info.forwardedPostId = fwdFrom.channelPost;
  }

  return info;
}

/**
 * Resolve a channel username to a consistent identifier.
 * Returns the username from the event's chat/peer if available.
 */
function resolveChannelUsername(event: NewMessageEvent): string {
  const chat = event.message?.chat;
  if (chat && 'username' in chat && chat.username) {
    return chat.username;
  }
  // Fallback: try to extract from peerId
  const peerId = event.message?.peerId;
  if (peerId && 'channelId' in peerId) {
    return `channel_${peerId.channelId}`;
  }
  return 'unknown';
}

/**
 * Build a t.me message link for a channel post.
 */
function buildMessageLink(channelUsername: string, messageId: number): string {
  return `https://t.me/${channelUsername}/${messageId}`;
}

/**
 * Convert a Telegram message into a RawEvent for the processing pipeline.
 */
function messageToRawEvent(
  message: Api.Message,
  channelUsername: string,
  channel: TelegramChannel | undefined,
): RawEvent {
  const text = extractMessageText(message);
  const messageId = message.id;
  const timestamp = message.date
    ? new Date(message.date * 1000)
    : new Date();

  const forwardInfo = extractForwardInfo(message);

  const rawData: Record<string, unknown> = {
    messageId,
    channelUsername,
    channelName: channel?.name || channelUsername,
    messageLink: buildMessageLink(channelUsername, messageId),
    hasMedia: !!message.media,
    isForwarded: !!forwardInfo,
    reliability: channel?.reliability ?? 0.50,
  };

  if (forwardInfo) {
    rawData.forwardInfo = forwardInfo;
  }

  if (message.media) {
    rawData.mediaType = message.media.className;
  }

  return {
    sourceType: 'telegram',
    sourceId: `telegram:${channelUsername}:${messageId}`,
    title: text.length > 120 ? text.substring(0, 117) + '...' : text,
    description: text,
    eventType: undefined, // Will be determined by NLP pipeline
    occurredAt: timestamp,
    rawData,
  };
}

/**
 * Check if a message passes the keyword relevance filter for its channel.
 * If the channel has no keywords configured, all messages pass.
 */
function passesKeywordFilter(text: string, channel: TelegramChannel | undefined): boolean {
  if (!channel || channel.keywords.length === 0) {
    return true;
  }

  const lowerText = text.toLowerCase();
  return channel.keywords.some((keyword) => lowerText.includes(keyword.toLowerCase()));
}

// ---------------------------------------------------------------------------
// Event handler
// ---------------------------------------------------------------------------

/**
 * Handle a new message event from a monitored channel.
 */
async function handleNewMessage(event: NewMessageEvent): Promise<void> {
  try {
    const message = event.message;
    if (!message) return;

    const channelUsername = resolveChannelUsername(event);
    const messageId = message.id;
    const text = extractMessageText(message);

    // Skip empty messages
    if (!text || text.trim().length === 0) {
      logger.debug('Skipping empty Telegram message', {
        channel: channelUsername,
        messageId,
      });
      return;
    }

    // Check Redis dedup
    if (await isMessageProcessed(channelUsername, messageId)) {
      logger.debug('Skipping already-processed Telegram message', {
        channel: channelUsername,
        messageId,
      });
      return;
    }

    // Keyword relevance filter
    const channel = getChannelByUsername(channelUsername);
    if (!passesKeywordFilter(text, channel)) {
      logger.debug('Telegram message filtered by keywords', {
        channel: channelUsername,
        messageId,
        textPreview: text.substring(0, 80),
      });
      // Still mark as processed so we don't re-check it
      await markMessageProcessed(channelUsername, messageId);
      return;
    }

    // Convert to RawEvent
    const rawEvent = messageToRawEvent(message, channelUsername, channel);

    logger.info('Telegram message received', {
      channel: channelUsername,
      messageId,
      textLength: text.length,
      hasMedia: !!message.media,
      isForwarded: !!message.fwdFrom,
      messageLink: buildMessageLink(channelUsername, messageId),
    });

    // Mark as processed
    await markMessageProcessed(channelUsername, messageId);

    // Send to processing pipeline
    if (eventCallback) {
      await eventCallback([rawEvent]);
    }
  } catch (error) {
    logger.error('Error handling Telegram message', error);
  }
}

// ---------------------------------------------------------------------------
// Backfill: fetch recent messages on startup
// ---------------------------------------------------------------------------

/**
 * Fetch recent messages from a channel for initial backfill.
 * This ensures we don't miss messages that arrived while the worker was down.
 */
async function backfillChannel(
  telegramClient: TelegramClient,
  channel: TelegramChannel,
): Promise<RawEvent[]> {
  const events: RawEvent[] = [];

  try {
    const entity = await telegramClient.getEntity(channel.username);

    const messages = await telegramClient.getMessages(entity, {
      limit: BACKFILL_LIMIT,
    });

    for (const message of messages) {
      if (!(message instanceof Api.Message)) continue;

      const text = extractMessageText(message);
      if (!text || text.trim().length === 0) continue;

      // Check if already processed
      if (await isMessageProcessed(channel.username, message.id)) continue;

      // Keyword filter
      if (!passesKeywordFilter(text, channel)) {
        await markMessageProcessed(channel.username, message.id);
        continue;
      }

      const rawEvent = messageToRawEvent(message, channel.username, channel);
      events.push(rawEvent);
      await markMessageProcessed(channel.username, message.id);
    }

    logger.info('Telegram channel backfill complete', {
      channel: channel.username,
      messagesChecked: messages.length,
      newEvents: events.length,
    });
  } catch (error) {
    logger.error('Telegram channel backfill failed', error, {
      channel: channel.username,
    });
  }

  return events;
}

// ---------------------------------------------------------------------------
// Connection management
// ---------------------------------------------------------------------------

/**
 * Set up the NewMessage event handler for all configured channels.
 */
function setupEventHandlers(telegramClient: TelegramClient, channels: TelegramChannel[]): void {
  const channelUsernames = channels.map((ch) => ch.username);

  telegramClient.addEventHandler(
    handleNewMessage,
    new NewMessage({
      chats: channelUsernames,
    }),
  );

  logger.info('Telegram event handlers registered', {
    channels: channelUsernames,
  });
}

/**
 * Attempt to reconnect after a disconnection.
 */
async function attemptReconnect(): Promise<void> {
  if (!isRunning || !client) return;

  reconnectAttempts++;

  if (reconnectAttempts > MAX_RECONNECT_ATTEMPTS) {
    logger.error('Telegram max reconnect attempts reached, giving up', undefined, {
      attempts: reconnectAttempts,
    });
    isRunning = false;
    return;
  }

  logger.warn('Telegram reconnecting...', {
    attempt: reconnectAttempts,
    maxAttempts: MAX_RECONNECT_ATTEMPTS,
    delayMs: RECONNECT_DELAY_MS * reconnectAttempts,
  });

  // Exponential-ish backoff
  await new Promise((resolve) => setTimeout(resolve, RECONNECT_DELAY_MS * reconnectAttempts));

  try {
    await client.connect();
    reconnectAttempts = 0;
    logger.info('Telegram reconnected successfully');
  } catch (error) {
    logger.error('Telegram reconnect failed', error, {
      attempt: reconnectAttempts,
    });
    // Try again
    await attemptReconnect();
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Set the callback for processing received Telegram events.
 * Must be called before startTelegramMonitor() for events to be processed.
 */
export function setEventCallback(callback: (events: RawEvent[]) => Promise<void>): void {
  eventCallback = callback;
}

/**
 * Start the Telegram OSINT channel monitor.
 *
 * This is a persistent real-time listener (not cron-based).
 * It connects to Telegram, backfills recent messages from configured channels,
 * and then listens for new messages in real-time.
 *
 * Required env vars:
 * - TELEGRAM_API_ID: Telegram API ID (from https://my.telegram.org)
 * - TELEGRAM_API_HASH: Telegram API hash
 * - TELEGRAM_SESSION: GramJS StringSession (run generateSession() first)
 *
 * Does NOT throw on failure -- logs errors and returns gracefully.
 * The worker continues running without Telegram if credentials are missing.
 */
export async function startTelegramMonitor(): Promise<void> {
  if (isRunning) {
    logger.warn('Telegram monitor already running');
    return;
  }

  // Validate credentials
  const credentials = getTelegramCredentials();
  if (!credentials) {
    logger.warn('Telegram monitor disabled -- missing API credentials');
    return;
  }

  const sessionString = process.env.TELEGRAM_SESSION;
  if (!sessionString) {
    logger.warn('Telegram monitor disabled -- TELEGRAM_SESSION not set. Run generateSession() first.');
    return;
  }

  const channels = getTelegramChannels();
  if (channels.length === 0) {
    logger.warn('Telegram monitor disabled -- no channels configured');
    return;
  }

  logger.info('Starting Telegram monitor', {
    channels: channels.map((ch) => ch.username),
    channelCount: channels.length,
  });

  try {
    const session = getSession();

    client = new TelegramClient(session, credentials.apiId, credentials.apiHash, {
      connectionRetries: 5,
      timeout: CONNECTION_TIMEOUT_MS,
      autoReconnect: true,
    });

    // Connect
    await client.connect();

    if (!await client.checkAuthorization()) {
      logger.error('Telegram session is not authorized. Run generateSession() to create a new session.');
      await client.disconnect();
      client = null;
      return;
    }

    isRunning = true;
    reconnectAttempts = 0;

    logger.info('Telegram client connected and authorized');

    // Set up event handlers for real-time monitoring
    setupEventHandlers(client, channels);

    // Backfill recent messages from all channels
    const allBackfillEvents: RawEvent[] = [];
    for (const channel of channels) {
      const events = await backfillChannel(client, channel);
      allBackfillEvents.push(...events);
    }

    if (allBackfillEvents.length > 0 && eventCallback) {
      logger.info('Processing Telegram backfill events', {
        count: allBackfillEvents.length,
      });
      await eventCallback(allBackfillEvents);
    }

    // Set up disconnect handler for auto-reconnect
    client.addEventHandler(async () => {
      if (isRunning) {
        logger.warn('Telegram client disconnected unexpectedly');
        await attemptReconnect();
      }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    }, undefined as any);

    logger.info('Telegram monitor started successfully', {
      channels: channels.map((ch) => ch.username),
      backfillEvents: allBackfillEvents.length,
    });
  } catch (error) {
    logger.error('Failed to start Telegram monitor', error);
    isRunning = false;

    if (client) {
      try {
        await client.disconnect();
      } catch {
        // Ignore disconnect errors during cleanup
      }
      client = null;
    }
  }
}

/**
 * Stop the Telegram monitor gracefully.
 * Disconnects the client and cleans up resources.
 */
export async function stopTelegramMonitor(): Promise<void> {
  if (!isRunning && !client) {
    logger.debug('Telegram monitor not running, nothing to stop');
    return;
  }

  isRunning = false;

  logger.info('Stopping Telegram monitor...');

  if (client) {
    try {
      await client.disconnect();
      logger.info('Telegram client disconnected');
    } catch (error) {
      logger.error('Error disconnecting Telegram client', error);
    }
    client = null;
  }

  eventCallback = null;
  reconnectAttempts = 0;

  logger.info('Telegram monitor stopped');
}

/**
 * Get the current status of the Telegram monitor.
 */
export function getTelegramStatus(): {
  isRunning: boolean;
  isConnected: boolean;
  reconnectAttempts: number;
} {
  return {
    isRunning,
    isConnected: client?.connected ?? false,
    reconnectAttempts,
  };
}
