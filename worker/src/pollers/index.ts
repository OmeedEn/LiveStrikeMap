/**
 * Barrel export for all OSINT data pollers.
 * Each poller fetches data from a specific source and returns normalized events.
 *
 * Implemented: GDELT (Task 3.2), ACLED (Task 3.3), NASA FIRMS (Task 3.4),
 *              RSS (Task 5.2), Telegram (Task 5.1),
 *              IODA (Task 7.3), Cloudflare Radar (Task 7.3)
 * Stubs remaining: UCDP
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

/** Re-export the real IODA poller */
export { pollIODA as pollIoda, storeInfraStatus as storeIodaStatus } from './ioda';
export type { InfraStatus } from './ioda';

/** Re-export the real Cloudflare Radar poller */
export { pollCloudflareRadar as pollCloudflare, storeCloudflareStatus } from './cloudflare-radar';

/** Stub: Poll UCDP for conflict dataset updates */
export async function pollUcdp(): Promise<PollResult> {
  logger.debug('UCDP poller stub called');
  return { source: 'ucdp', eventsFound: 0, eventsNew: 0, duration: 0, errors: [] };
}
