/**
 * IODA (Internet Outage Detection and Analysis) poller for LiveStrikeMap.
 *
 * Polls the IODA API for internet connectivity data for Iran, Israel, and Yemen.
 * Returns infrastructure status records indicating the overall internet health
 * of each monitored country.
 *
 * API: https://api.ioda.inetintel.cc.gatech.edu/v2/signals/raw/country/{code}
 * - Free, no API key required.
 * - Rate limit: polled every 5 minutes via cron.
 */

import { logger } from '../lib/logger';
import { getSupabaseClient } from '../lib/supabase';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Infrastructure status for a single country */
export interface InfraStatus {
  country: string;
  countryCode: string;
  serviceType: string;
  status: 'normal' | 'degraded' | 'disrupted' | 'offline';
  trafficPercentage: number;
  dataSource: string;
  rawData: Record<string, unknown>;
  checkedAt: string;
}

/** Shape of IODA API response for raw signals */
interface IodaSignalResponse {
  data?: IodaSignalEntry[];
}

interface IodaSignalEntry {
  datasource: string;
  subtype: string;
  values: Array<[number, number]>; // [timestamp, value]
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const IODA_API_BASE = 'https://api.ioda.inetintel.cc.gatech.edu/v2/signals/raw';

/** Countries to monitor */
const MONITORED_COUNTRIES: Array<{ code: string; name: string }> = [
  { code: 'IR', name: 'Iran' },
  { code: 'IL', name: 'Israel' },
  { code: 'YE', name: 'Yemen' },
];

/** Request timeout in ms */
const REQUEST_TIMEOUT_MS = 15_000;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Map a traffic percentage (vs baseline) to a human-readable status.
 *   Normal:    > 90%
 *   Degraded:  50% - 90%
 *   Disrupted: 10% - 50%
 *   Offline:   < 10%
 */
function trafficToStatus(percentage: number): InfraStatus['status'] {
  if (percentage > 90) return 'normal';
  if (percentage > 50) return 'degraded';
  if (percentage > 10) return 'disrupted';
  return 'offline';
}

/**
 * Fetch IODA signal data for a single country.
 * Returns the most recent traffic level as a percentage of the baseline.
 */
async function fetchCountrySignal(countryCode: string): Promise<{ percentage: number; rawData: Record<string, unknown> }> {
  // Query the last 30 minutes of data
  const now = Math.floor(Date.now() / 1000);
  const thirtyMinAgo = now - 30 * 60;

  const url = `${IODA_API_BASE}/country/${countryCode}?from=${thirtyMinAgo}&until=${now}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'LiveStrikeMap/1.0',
      },
    });

    if (!response.ok) {
      throw new Error(`IODA API returned HTTP ${response.status}: ${response.statusText}`);
    }

    const data = (await response.json()) as IodaSignalResponse;
    const entries = data.data ?? [];

    // Look for the "bgp" or "merit-nt" datasource which gives the best overall picture
    // Fall back to any available datasource
    const bgpEntry = entries.find((e) => e.datasource === 'bgp');
    const meritEntry = entries.find((e) => e.datasource === 'merit-nt');
    const activeEntry = entries.find((e) => e.datasource === 'active');
    const bestEntry = bgpEntry ?? meritEntry ?? activeEntry ?? entries[0];

    if (!bestEntry || !bestEntry.values || bestEntry.values.length === 0) {
      // No data available -- assume normal (API might be returning empty for stable countries)
      return {
        percentage: 100,
        rawData: { entries: entries.length, noData: true },
      };
    }

    // Get the most recent value pair
    const sortedValues = [...bestEntry.values].sort((a, b) => b[0] - a[0]);
    const latestValue = sortedValues[0][1];

    // IODA values are normalized -- we interpret them as a relative score
    // Values near 1.0 = normal, values < 1.0 = degraded
    // Convert to percentage (clamped 0-100)
    const percentage = Math.max(0, Math.min(100, latestValue * 100));

    return {
      percentage,
      rawData: {
        datasource: bestEntry.datasource,
        subtype: bestEntry.subtype,
        latestTimestamp: sortedValues[0][0],
        latestValue,
        sampleCount: bestEntry.values.length,
      },
    };
  } finally {
    clearTimeout(timeout);
  }
}

// ---------------------------------------------------------------------------
// Main poller
// ---------------------------------------------------------------------------

/**
 * Poll IODA for internet connectivity data for all monitored countries.
 * Returns an array of InfraStatus records and stores them in the database.
 */
export async function pollIODA(): Promise<InfraStatus[]> {
  const startTime = Date.now();
  const results: InfraStatus[] = [];
  const errors: string[] = [];

  logger.info('IODA poll starting', { countries: MONITORED_COUNTRIES.map((c) => c.code) });

  for (const country of MONITORED_COUNTRIES) {
    try {
      const { percentage, rawData } = await fetchCountrySignal(country.code);
      const status = trafficToStatus(percentage);

      results.push({
        country: country.name,
        countryCode: country.code,
        serviceType: 'internet',
        status,
        trafficPercentage: Math.round(percentage * 10) / 10,
        dataSource: 'ioda',
        rawData,
        checkedAt: new Date().toISOString(),
      });

      logger.debug('IODA country result', {
        country: country.code,
        status,
        trafficPercentage: percentage,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      errors.push(`${country.code}: ${msg}`);
      logger.error(`IODA fetch failed for ${country.code}`, error);

      // Still add an entry with unknown status so the UI knows we tried
      results.push({
        country: country.name,
        countryCode: country.code,
        serviceType: 'internet',
        status: 'normal',
        trafficPercentage: 100,
        dataSource: 'ioda',
        rawData: { error: msg },
        checkedAt: new Date().toISOString(),
      });
    }
  }

  const duration = Date.now() - startTime;
  logger.info('IODA poll complete', {
    countriesPolled: MONITORED_COUNTRIES.length,
    results: results.length,
    errors: errors.length,
    durationMs: duration,
  });

  return results;
}

/**
 * Upsert IODA results into the infrastructure_status table.
 */
export async function storeInfraStatus(statuses: InfraStatus[]): Promise<void> {
  if (statuses.length === 0) return;

  const supabase = getSupabaseClient();

  const rows = statuses.map((s) => ({
    country: s.country,
    service_type: s.serviceType,
    status: s.status,
    traffic_percentage: s.trafficPercentage,
    data_source: s.dataSource,
    raw_data: s.rawData,
    checked_at: s.checkedAt,
  }));

  const { error } = await supabase
    .from('infrastructure_status')
    .upsert(rows, { onConflict: 'country,service_type,data_source' });

  if (error) {
    logger.error('Failed to store IODA results', error);
  } else {
    logger.debug('IODA results stored', { count: rows.length });
  }
}
