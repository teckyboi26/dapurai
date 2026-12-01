import { NextResponse } from "next/server";
import { usageEventSchema } from "@/validations/usage";

// Events are stored once Supabase is configured (Milestone 5).
// For now they are logged server-side so the pipeline is testable.
const events: unknown[] = [];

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
    id: crypto.randomUUID(),
    ...parsed.data,
    created_at: new Date().toISOString(),
  };
  events.push(event);
  console.log("[usage]", event.event_type, event.session_id);

  return NextResponse.json({ ok: true, id: event.id });
}

export async function GET() {
  return NextResponse.json({ count: events.length });
}
