/**
 * Push Subscription API Route
 *
 * POST:   Store a PushSubscription in Supabase push_subscriptions table
 * DELETE: Remove a PushSubscription by endpoint
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// ---------------------------------------------------------------------------
// Supabase server-side client (uses service role key for write access)
// Uses untyped client to avoid naming conflicts with browser PushSubscription
// ---------------------------------------------------------------------------

function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error("Supabase environment variables are not configured");
  }

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

interface SubscriptionPayload {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

function isValidSubscription(body: unknown): body is SubscriptionPayload {
  if (typeof body !== "object" || body === null) return false;

  const obj = body as Record<string, unknown>;

  if (typeof obj.endpoint !== "string" || !obj.endpoint.startsWith("https://"))
    return false;

  if (typeof obj.keys !== "object" || obj.keys === null) return false;

  const keys = obj.keys as Record<string, unknown>;
  if (typeof keys.p256dh !== "string" || keys.p256dh.length === 0) return false;
  if (typeof keys.auth !== "string" || keys.auth.length === 0) return false;

  return true;
}

// ---------------------------------------------------------------------------
// POST: Store subscription
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();

    if (!isValidSubscription(body)) {
      return NextResponse.json(
        {
          error:
            "Invalid subscription payload. Requires endpoint and keys (p256dh, auth).",
        },
        { status: 400 }
      );
    }

    const supabase = getServerSupabase();

    // Upsert by endpoint to avoid duplicates
    const { error } = await supabase.from("push_subscriptions").upsert(
      {
        endpoint: body.endpoint,
        keys: body.keys,
        event_types: [],
        countries: [],
        min_severity: "high",
        consecutive_failures: 0,
      },
      { onConflict: "endpoint" }
    );

    if (error) {
      console.error("[subscribe] Supabase upsert error:", error);
      return NextResponse.json(
        { error: "Failed to store subscription" },
        { status: 500 }
      );
    }

    return NextResponse.json({ status: "subscribed" }, { status: 201 });
  } catch (err) {
    console.error("[subscribe] POST error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------------
// DELETE: Remove subscription
// ---------------------------------------------------------------------------

export async function DELETE(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;

    if (
      typeof body.endpoint !== "string" ||
      !body.endpoint.startsWith("https://")
    ) {
      return NextResponse.json({ error: "Invalid endpoint" }, { status: 400 });
    }

    const supabase = getServerSupabase();

    const { error } = await supabase
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", body.endpoint);

    if (error) {
      console.error("[subscribe] Supabase delete error:", error);
      return NextResponse.json(
        { error: "Failed to remove subscription" },
        { status: 500 }
      );
    }

    return NextResponse.json({ status: "unsubscribed" }, { status: 200 });
  } catch (err) {
    console.error("[subscribe] DELETE error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
