import { NextResponse } from "next/server";
import { usageEventSchema } from "@/validations/usage";
import { recordUsageEvents } from "@/lib/supabase/store";
import { USAGE_EVENT_TYPES } from "@/constants";

/**
 * POST /api/usage — usage event beacon (Feature: activity tracking).
 * Events are stored in Supabase when configured; always accepted otherwise
 * so the client never blocks on analytics failures.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid body." }, { status: 400 });
  }

  const parsed = usageEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid event." }, { status: 400 });
  }

  const event = {
    event_type: parsed.data.event_type,
    session_id: parsed.data.session_id,
    event_data: parsed.data.event_data ?? {},
  };

  const result = await recordUsageEvents([event]);
  return NextResponse.json({ ok: true, stored: result.stored });
}

/**
 * GET /api/usage — activity summary for the demonstration dashboard.
 */
export async function GET() {
  const summary = await getActivity();
  if (!summary) {
    return NextResponse.json(
      {
        configured: false,
        total_scans: 0,
        total_ingredients_detected: 0,
        total_recipes_generated: 0,
        recipes_selected: 0,
        cooking_sessions_started: 0,
        total_events: 0,
        recent_events: [],
      },
      { status: 200 }
    );
  }
  return NextResponse.json({ configured: true, ...summary });
}

async function getActivity() {
  const { getActivitySummary } = await import("@/lib/supabase/store");
  return getActivitySummary();
}

void USAGE_EVENT_TYPES;
