"use client";

/**
 * InfraPanel -- panel showing internet connectivity status for all 3 monitored
 * countries (Iran, Israel, Yemen). Fetches from Supabase infrastructure_status
 * table and falls back to mock data when Supabase is not configured.
 *
 * Wrapped in a TacticalPanel with "INFRASTRUCTURE STATUS" header.
 * Compact layout designed for sidebar placement.
 */

import { useEffect, useState, useCallback } from "react";
import TacticalPanel from "@/components/ui/TacticalPanel";
import ConnectivityStatus from "./ConnectivityStatus";
import type { ConnectivityLevel } from "./ConnectivityStatus";
import type { InfrastructureStatus } from "@/types/database";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface InfraRecord {
  country: string;
  countryCode: string;
  status: ConnectivityLevel;
  trafficPercentage: number;
  lastUpdated: string;
}

// ---------------------------------------------------------------------------
// Mock data (used when Supabase is not configured or no data in DB)
// ---------------------------------------------------------------------------

const MOCK_DATA: InfraRecord[] = [
  {
    country: "Iran",
    countryCode: "IR",
    status: "normal",
    trafficPercentage: 97,
    lastUpdated: new Date().toISOString(),
  },
  {
    country: "Israel",
    countryCode: "IL",
    status: "normal",
    trafficPercentage: 100,
    lastUpdated: new Date().toISOString(),
  },
  {
    country: "Yemen",
    countryCode: "YE",
    status: "degraded",
    trafficPercentage: 68,
    lastUpdated: new Date().toISOString(),
  },
];

/** Map of country codes for lookup */
const COUNTRY_CODE_MAP: Record<string, string> = {
  Iran: "IR",
  Israel: "IL",
  Yemen: "YE",
};

// ---------------------------------------------------------------------------
// Auto-refresh interval (5 minutes, matches worker cron)
// ---------------------------------------------------------------------------

const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function InfraPanel() {
  const [records, setRecords] = useState<InfraRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchInfraStatus = useCallback(async () => {
    // Check if Supabase is configured
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      setRecords(MOCK_DATA);
      setLoading(false);
      return;
    }

    try {
      const { supabase } = await import("@/lib/supabase-client");

      const { data: rawData, error } = await supabase
        .from("infrastructure_status")
        .select("*")
        .in("country", ["Iran", "Israel", "Yemen"])
        .order("checked_at", { ascending: false });

      // Cast to our known type (Supabase generics don't always resolve through .in())
      const data = rawData as InfrastructureStatus[] | null;

      if (error) {
        console.error("[InfraPanel] Supabase fetch error:", error);
        setRecords(MOCK_DATA);
        return;
      }

      if (!data || data.length === 0) {
        // No data yet -- show mock
        setRecords(MOCK_DATA);
        return;
      }

      // Deduplicate: take the most recent entry per country
      // (multiple sources like IODA + Cloudflare may exist)
      const latestByCountry = new Map<string, InfraRecord>();

      for (const row of data) {
        const existing = latestByCountry.get(row.country);
        const rowDate = new Date(row.checked_at).getTime();
        const existingDate = existing
          ? new Date(existing.lastUpdated).getTime()
          : 0;

        if (!existing || rowDate > existingDate) {
          // Validate status value
          const validStatuses: ConnectivityLevel[] = [
            "normal",
            "degraded",
            "disrupted",
            "offline",
          ];
          const status = validStatuses.includes(row.status as ConnectivityLevel)
            ? (row.status as ConnectivityLevel)
            : "normal";

          latestByCountry.set(row.country, {
            country: row.country,
            countryCode: COUNTRY_CODE_MAP[row.country] ?? "",
            status,
            trafficPercentage: row.traffic_percentage ?? 100,
            lastUpdated: row.checked_at,
          });
        }
      }

      const infraRecords = Array.from(latestByCountry.values());

      // Ensure all 3 countries are present (fill missing with defaults)
      for (const mock of MOCK_DATA) {
        if (!latestByCountry.has(mock.country)) {
          infraRecords.push(mock);
        }
      }

      // Sort by country name for consistent display
      infraRecords.sort((a, b) => a.country.localeCompare(b.country));

      setRecords(infraRecords);
    } catch (err) {
      console.error("[InfraPanel] Unexpected error:", err);
      setRecords(MOCK_DATA);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInfraStatus();
    const interval = setInterval(fetchInfraStatus, REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchInfraStatus]);

  // Derive overall status for panel variant
  const hasIssue = records.some((r) => r.status !== "normal");
  const panelVariant = hasIssue ? "alert" : "default";

  return (
    <TacticalPanel title="INFRASTRUCTURE STATUS" variant={panelVariant}>
      {/* Loading state */}
      {loading && (
        <div className="animate-tactical-pulse space-y-2">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-8 w-full rounded bg-tactical-green/5"
            />
          ))}
        </div>
      )}

      {/* Content */}
      {!loading && (
        <div className="space-y-1.5">
          {records.map((record) => (
            <ConnectivityStatus
              key={record.countryCode}
              country={record.country}
              countryCode={record.countryCode}
              status={record.status}
              trafficPercentage={record.trafficPercentage}
              lastUpdated={record.lastUpdated}
            />
          ))}

          {records.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-4 text-center">
              <span className="font-jetbrains text-xs uppercase tracking-widest text-tactical-muted">
                No connectivity data available
              </span>
            </div>
          )}
        </div>
      )}
    </TacticalPanel>
  );
}
