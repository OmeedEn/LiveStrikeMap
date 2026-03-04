/**
 * GramJS StringSession management for LiveStrikeMap.
 *
 * The Telegram integration requires a StringSession for persistent authentication.
 * - For production: Store the session string in TELEGRAM_SESSION env var.
 * - For initial setup: Run generateSession() interactively to create one.
 *
 * Session generation is a one-time interactive process that requires:
 * - TELEGRAM_API_ID and TELEGRAM_API_HASH from https://my.telegram.org
 * - A phone number or bot token for authentication
 */

import { StringSession } from 'telegram/sessions';
import { TelegramClient } from 'telegram';
import { logger } from '../lib/logger';

/**
 * Get a StringSession from the TELEGRAM_SESSION environment variable.
 *
 * Returns a StringSession initialized with the stored session string,
 * or an empty StringSession if the env var is not set (for first-time auth).
 */
export function getSession(): StringSession {
  const sessionString = process.env.TELEGRAM_SESSION || '';

  if (!sessionString) {
    logger.warn('TELEGRAM_SESSION env var not set -- using empty session (will need auth)');
  }

  return new StringSession(sessionString);
}

/**
 * Validate that required Telegram API credentials are present.
 * Returns the credentials or null if missing.
 */
export function getTelegramCredentials(): { apiId: number; apiHash: string } | null {
  const apiIdStr = process.env.TELEGRAM_API_ID;
  const apiHash = process.env.TELEGRAM_API_HASH;

  if (!apiIdStr || !apiHash) {
    logger.error('Missing Telegram API credentials', undefined, {
      hasApiId: !!apiIdStr,
      hasApiHash: !!apiHash,
      help: 'Get credentials at https://my.telegram.org',
    });
    return null;
  }

  const apiId = parseInt(apiIdStr, 10);
  if (isNaN(apiId)) {
    logger.error('TELEGRAM_API_ID must be a number', undefined, { value: apiIdStr });
    return null;
  }

  return { apiId, apiHash };
}

/**
 * Interactive session generation for first-time setup.
 *
 * Run this function once to generate a session string, then store it
 * in the TELEGRAM_SESSION environment variable.
 *
 * Usage (from project root):
 *   npx tsx -e "import { generateSession } from './src/utils/telegram-session'; generateSession();"
 *
 * This will prompt for phone number and verification code.
 */
export async function generateSession(): Promise<string> {
  const input = await import('input');
  const credentials = getTelegramCredentials();

  if (!credentials) {
    throw new Error(
      'Set TELEGRAM_API_ID and TELEGRAM_API_HASH env vars before generating session. ' +
      'Get them at https://my.telegram.org'
    );
  }

  const session = new StringSession('');
  const client = new TelegramClient(session, credentials.apiId, credentials.apiHash, {
    connectionRetries: 3,
  });

  console.log('\n--- Telegram Session Generator ---');
  console.log('This will authenticate with Telegram and produce a session string.');
  console.log('Store the output in TELEGRAM_SESSION env var.\n');

  await client.start({
    phoneNumber: async () => await input.text('Enter your phone number (with country code): '),
    password: async () => await input.text('Enter your 2FA password (if set): '),
    phoneCode: async () => await input.text('Enter the code you received: '),
    onError: (err: Error) => {
      console.error('Authentication error:', err.message);
    },
  });

  const sessionString = client.session.save() as unknown as string;

  console.log('\n--- Session Generated Successfully ---');
  console.log('Add this to your .env file:\n');
  console.log(`TELEGRAM_SESSION=${sessionString}`);
  console.log('\n--- Keep this secret! ---\n');

  await client.disconnect();

  return sessionString;
}
