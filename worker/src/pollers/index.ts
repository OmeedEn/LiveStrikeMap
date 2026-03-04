/**
 * Barrel export for all OSINT data pollers.
 * Each poller fetches data from a specific source and returns normalized events.
 *
 * Implemented: GDELT (Task 3.2), ACLED (Task 3.3), NASA FIRMS (Task 3.4), RSS (Task 5.2), Telegram (Task 5.1)
 * Stubs remaining: IODA, Cloudflare, UCDP
 */

import { logger } from '../lib/logger';

/** Common result type for all pollers */
export interface PollResult {
  source: string;
  eventsFound: number;
  eventsNew: number;
  duration: number;
  errors: string[];
}

/** Re-export the real GDELT poller */
export { pollGdelt } from './gdelt';

/** Re-export the real ACLED poller */
export { pollAcled } from './acled';

/** Re-export the real NASA FIRMS poller */
export { pollNasaFirms } from './nasa-firms';

/** Re-export the real RSS feeds poller */
export { pollRSSFeeds } from './rss';

/** Re-export the Telegram OSINT monitor (real-time, not cron-based) */
export {
  startTelegramMonitor,
  stopTelegramMonitor,
  setEventCallback as setTelegramEventCallback,
  getTelegramStatus,
} from './telegram';

/** Stub: Poll IODA for internet outages */
export async function pollIoda(): Promise<PollResult> {
  logger.debug('IODA poller stub called');
  return { source: 'ioda', eventsFound: 0, eventsNew: 0, duration: 0, errors: [] };
}

/** Stub: Poll Cloudflare Radar for traffic anomalies */
export async function pollCloudflare(): Promise<PollResult> {
  logger.debug('Cloudflare Radar poller stub called');
  return { source: 'cloudflare', eventsFound: 0, eventsNew: 0, duration: 0, errors: [] };
}

/** Stub: Poll UCDP for conflict dataset updates */
export async function pollUcdp(): Promise<PollResult> {
  logger.debug('UCDP poller stub called');
  return { source: 'ucdp', eventsFound: 0, eventsNew: 0, duration: 0, errors: [] };
}
