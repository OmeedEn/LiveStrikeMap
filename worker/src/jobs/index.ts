/**
 * Barrel export for cron job handlers.
 * Each job orchestrates polling + processing for a specific source or task.
 *
 * Flow: poller fetches raw events -> processRawEvents() handles
 * geocoding, dedup, confidence scoring, and Supabase insertion.
 */

import { logger } from '../lib/logger';
import {
  pollGdelt, pollAcled, pollNasaFirms, pollRSSFeeds,
  pollIoda, storeIodaStatus,
  pollCloudflare, storeCloudflareStatus,
  pollUcdp,
} from '../pollers';
import { processRawEvents } from '../processing';

/** Job: Fetch and process GDELT events */
export async function jobGdelt(): Promise<void> {
  const events = await pollGdelt();
  logger.info('GDELT poll complete', { eventsPolled: events.length });

  if (events.length > 0) {
    const pipelineResult = await processRawEvents(events);
    logger.info('GDELT pipeline complete', {
      inserted: pipelineResult.inserted,
      duplicates: pipelineResult.duplicates,
      failed: pipelineResult.failed,
    });
  }
}

/** Job: Fetch and process ACLED events */
export async function jobAcled(): Promise<void> {
  const { result, events } = await pollAcled();
  logger.info('ACLED poll complete', {
    source: result.source,
    eventsFound: result.eventsFound,
    duration: result.duration,
    errors: result.errors,
  });

  if (events.length > 0) {
    const pipelineResult = await processRawEvents(events);
    logger.info('ACLED pipeline complete', {
      inserted: pipelineResult.inserted,
      duplicates: pipelineResult.duplicates,
      failed: pipelineResult.failed,
    });
  }
}

/** Job: Fetch and process NASA FIRMS thermal data */
export async function jobNasaFirms(): Promise<void> {
  const { pollResult, events } = await pollNasaFirms();
  logger.info('NASA FIRMS poll complete', {
    source: pollResult.source,
    eventsFound: pollResult.eventsFound,
    classifiedMilitary: pollResult.eventsNew,
    duration: pollResult.duration,
    errors: pollResult.errors,
  });

  if (events.length > 0) {
    const pipelineResult = await processRawEvents(events);
    logger.info('NASA FIRMS pipeline complete', {
      inserted: pipelineResult.inserted,
      duplicates: pipelineResult.duplicates,
      failed: pipelineResult.failed,
    });
  }
}

/** Job: Fetch and process RSS feeds */
export async function jobRssFeeds(): Promise<void> {
  const { result, events } = await pollRSSFeeds();
  logger.info('RSS poll complete', {
    source: result.source,
    eventsFound: result.eventsFound,
    duration: result.duration,
    errors: result.errors,
  });

  if (events.length > 0) {
    const pipelineResult = await processRawEvents(events);
    logger.info('RSS pipeline complete', {
      inserted: pipelineResult.inserted,
      duplicates: pipelineResult.duplicates,
      failed: pipelineResult.failed,
    });
  }
}

/** Job: Fetch IODA internet outage data and store in infrastructure_status */
export async function jobIoda(): Promise<void> {
  const statuses = await pollIoda();
  logger.info('IODA job polled', { statusCount: statuses.length });

  if (statuses.length > 0) {
    await storeIodaStatus(statuses);
    logger.info('IODA job complete', {
      countries: statuses.map((s) => `${s.countryCode}:${s.status}`),
    });
  }
}

/** Job: Fetch Cloudflare Radar traffic data and store in infrastructure_status */
export async function jobCloudflare(): Promise<void> {
  const statuses = await pollCloudflare();
  logger.info('Cloudflare Radar job polled', { statusCount: statuses.length });

  if (statuses.length > 0) {
    await storeCloudflareStatus(statuses);
    logger.info('Cloudflare Radar job complete', {
      countries: statuses.map((s) => `${s.countryCode}:${s.status}`),
    });
  }
}

/** Job: Fetch UCDP conflict dataset updates */
export async function jobUcdp(): Promise<void> {
  const result = await pollUcdp();
  logger.info('UCDP job result', {
    source: result.source,
    eventsFound: result.eventsFound,
    duration: result.duration,
  });
}

/** Job: Generate AI situation summary using Claude */
export { jobSituationSummary } from './situation-summary';
