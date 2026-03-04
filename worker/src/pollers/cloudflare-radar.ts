/**
 * Cloudflare Radar poller for LiveStrikeMap.
 *
 * Polls the Cloudflare Radar API for internet outage annotations
 * affecting Iran, Israel, and Yemen. Extracts active outages with
 * scope and severity information.
 *
 * API: https://api.cloudflare.com/client/v4/radar/annotations/outages
 * - Requires CLOUDFLARE_API_TOKEN env var (Radar read permission).
 * - Polled every 5 minutes via cron.
 */

import { logger } from '../lib/logger';
import type { InfraStatus } from './ioda';
import { getSupabaseClient } from '../lib/supabase';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Cloudflare Radar outage annotation */
interface CloudflareOutage {
  id: string;
  asn: number | null;
  asnName: string | null;
  asnLocation: string | null;
  locationCode: string;
  startDate: string;
  endDate: string | null;
  linkedUrl: string | null;
  scope: string;           // "country", "region", "asn", etc.
  eventType: string;       // "OUTAGE", "LIKELY_OUTAGE", "POSSIBLE_OUTAGE"
  description: string;
}

/** Cloudflare Radar API response shape */
interface CloudflareRadarResponse {
  success: boolean;
  errors: Array<{ message: string }>;
  result: {
    annotations: CloudflareOutage[];
  };
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Countries to monitor (ISO alpha-2 codes) */
const MONITORED_COUNTRY_CODES = ['IR', 'IL', 'YE'];

/** Map country codes to names */
const COUNTRY_NAMES: Record<string, string> = {
  IR: 'Iran',
  IL: 'Israel',
  YE: 'Yemen',
};

/** Request timeout in ms */
const REQUEST_TIMEOUT_MS = 15_000;

/** Severity mapping from Cloudflare event types */
const SEVERITY_MAP: Record<string, InfraStatus['status']> = {
  OUTAGE: 'offline',
  LIKELY_OUTAGE: 'disrupted',
  POSSIBLE_OUTAGE: 'degraded',
};

// ---------------------------------------------------------------------------
// Main poller
// ---------------------------------------------------------------------------

/**
 * Poll Cloudflare Radar for outage annotations affecting monitored countries.
 * Returns InfraStatus records for any active outages found.
 */
export async function pollCloudflareRadar(): Promise<InfraStatus[]> {
  const startTime = Date.now();
  const results: InfraStatus[] = [];

  const apiToken = process.env.CLOUDFLARE_API_TOKEN;

  if (!apiToken) {
    logger.warn('CLOUDFLARE_API_TOKEN not set -- Cloudflare Radar poller skipped');
    // Return normal status for all countries when API token is missing
    for (const code of MONITORED_COUNTRY_CODES) {
      results.push({
        country: COUNTRY_NAMES[code],
        countryCode: code,
        serviceType: 'internet',
        status: 'normal',
        trafficPercentage: 100,
        dataSource: 'cloudflare',
        rawData: { skipped: true, reason: 'no_api_token' },
        checkedAt: new Date().toISOString(),
      });
    }
    return results;
  }

  logger.info('Cloudflare Radar poll starting');

  try {
    // Query for outages in the last 24 hours
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const params = new URLSearchParams({
      dateStart: oneDayAgo.toISOString(),
      dateEnd: now.toISOString(),
      format: 'json',
      limit: '100',
    });

    // Add location filters for each country
    for (const code of MONITORED_COUNTRY_CODES) {
      params.append('location', code);
    }

    const url = `https://api.cloudflare.com/client/v4/radar/annotations/outages?${params.toString()}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'Authorization': `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Cloudflare Radar API returned HTTP ${response.status}: ${response.statusText}`);
      }

      const data = (await response.json()) as CloudflareRadarResponse;

      if (!data.success) {
        const errMsg = data.errors.map((e) => e.message).join(', ');
        throw new Error(`Cloudflare Radar API error: ${errMsg}`);
      }

      const annotations = data.result?.annotations ?? [];

      logger.info('Cloudflare Radar annotations fetched', { total: annotations.length });

      // Group active outages by country
      const outagesByCountry = new Map<string, CloudflareOutage[]>();
      for (const code of MONITORED_COUNTRY_CODES) {
        outagesByCountry.set(code, []);
      }

      for (const outage of annotations) {
        const code = outage.locationCode?.toUpperCase();
        if (code && MONITORED_COUNTRY_CODES.includes(code)) {
          // Only include active outages (no end date or end date in the future)
          const isActive = !outage.endDate || new Date(outage.endDate) > now;
          if (isActive) {
            outagesByCountry.get(code)?.push(outage);
          }
        }
      }

      // Build InfraStatus for each country
      for (const code of MONITORED_COUNTRY_CODES) {
        const countryOutages = outagesByCountry.get(code) ?? [];

        if (countryOutages.length === 0) {
          // No active outages -- normal
          results.push({
            country: COUNTRY_NAMES[code],
            countryCode: code,
            serviceType: 'internet',
            status: 'normal',
            trafficPercentage: 100,
            dataSource: 'cloudflare',
            rawData: { activeOutages: 0 },
            checkedAt: new Date().toISOString(),
          });
        } else {
          // Take the worst severity from active outages
          let worstStatus: InfraStatus['status'] = 'normal';
          const statusPriority: Record<string, number> = {
            normal: 0,
            degraded: 1,
            disrupted: 2,
            offline: 3,
          };

          for (const outage of countryOutages) {
            const mapped = SEVERITY_MAP[outage.eventType] ?? 'degraded';
            if (statusPriority[mapped] > statusPriority[worstStatus]) {
              worstStatus = mapped;
            }
          }

          // Estimate traffic percentage from status
          const trafficEstimate: Record<string, number> = {
            normal: 100,
            degraded: 70,
            disrupted: 30,
            offline: 5,
          };

          results.push({
            country: COUNTRY_NAMES[code],
            countryCode: code,
            serviceType: 'internet',
            status: worstStatus,
            trafficPercentage: trafficEstimate[worstStatus],
            dataSource: 'cloudflare',
            rawData: {
              activeOutages: countryOutages.length,
              outages: countryOutages.map((o) => ({
                id: o.id,
                scope: o.scope,
                eventType: o.eventType,
                startDate: o.startDate,
                endDate: o.endDate,
                description: o.description,
              })),
            },
            checkedAt: new Date().toISOString(),
          });
        }
      }
    } finally {
      clearTimeout(timeout);
    }
  } catch (error) {
    logger.error('Cloudflare Radar poll failed', error);

    // Return normal status for all countries on error
    for (const code of MONITORED_COUNTRY_CODES) {
      results.push({
        country: COUNTRY_NAMES[code],
        countryCode: code,
        serviceType: 'internet',
        status: 'normal',
        trafficPercentage: 100,
        dataSource: 'cloudflare',
        rawData: { error: error instanceof Error ? error.message : String(error) },
        checkedAt: new Date().toISOString(),
      });
    }
  }

  const duration = Date.now() - startTime;
  logger.info('Cloudflare Radar poll complete', {
    resultsCount: results.length,
    durationMs: duration,
  });

  return results;
}

/**
 * Upsert Cloudflare Radar results into the infrastructure_status table.
 */
export async function storeCloudflareStatus(statuses: InfraStatus[]): Promise<void> {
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
    logger.error('Failed to store Cloudflare Radar results', error);
  } else {
    logger.debug('Cloudflare Radar results stored', { count: rows.length });
  }
}
