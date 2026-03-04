/**
 * GET /api/summaries
 *
 * Returns the latest AI-generated situation summary.
 * Falls back to a mock summary when Supabase is not configured.
 */

import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

/** Mock summary used when Supabase is not available (local dev). */
const MOCK_SUMMARY = {
  id: "mock-summary-001",
  summary_text:
    "Monitoring activity across the Middle East region shows moderate levels of conflict events in the past hour. Multiple drone and missile-related incidents have been reported across Iran, Israel, and Yemen, with the majority concentrated along established conflict corridors.\n\nIsraeli air defense systems have engaged several incoming projectiles over northern and southern sectors. Houthi forces in Yemen continue asymmetric operations targeting maritime and infrastructure assets in the Red Sea corridor. Iranian military installations report elevated readiness postures.\n\nOverall threat assessment remains at MEDIUM with no immediate indicators of large-scale escalation beyond ongoing operational patterns.",
  threat_level: "medium" as const,
  key_developments: [
    "Israeli Iron Dome intercepted multiple projectiles over Haifa and Ashkelon",
    "Drone launch activity detected from western Yemen toward Red Sea shipping lanes",
    "Iranian military base near Isfahan placed on heightened alert status",
    "Infrastructure damage reported at Hodeidah port facility following aerial strike",
  ],
  escalation_indicators: [
    "Increased drone launch frequency from Yemen compared to previous 24-hour period",
    "Unusual troop movement patterns near Iranian-Iraqi border region",
  ],
  event_count: 12,
  time_range_start: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
  time_range_end: new Date().toISOString(),
  created_at: new Date().toISOString(),
};

export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Fall back to mock if Supabase is not configured
  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json({ data: MOCK_SUMMARY, source: "mock" });
  }

  try {
    const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey);

    const { data, error } = await supabase
      .from("situation_summaries")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (error || !data) {
      // No summaries in DB yet -- return mock
      return NextResponse.json({ data: MOCK_SUMMARY, source: "mock" });
    }

    return NextResponse.json({ data, source: "live" });
  } catch {
    return NextResponse.json({ data: MOCK_SUMMARY, source: "mock" });
  }
}
