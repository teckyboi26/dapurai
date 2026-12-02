import { NextResponse } from "next/server";
import { z } from "zod";
import {
  saveKitchenPreferences,
  getKitchenPreferences,
} from "@/lib/supabase/store";
import { COOKING_TIME_PREFERENCES } from "@/constants";

/**
 * Kitchen preferences API — appliances, basic equipment and cooking
 * time preference, scoped to an anonymous profile id.
 *
 * GET  /api/preferences?profile_id=<uuid>
 * POST /api/preferences { profile_id, appliances, basic_equipment,
 *                         cooking_time_preference }
 */

const TIME_IDS = COOKING_TIME_PREFERENCES.map((c) => c.id) as [
  string,
  ...string[]
];

const preferencesSchema = z.object({
  profile_id: z.string().uuid(),
  appliances: z.array(z.string().min(1).max(60)).max(40).default([]),
  basic_equipment: z.array(z.string().min(1).max(60)).max(40).default([]),
  cooking_time_preference: z
    .enum(TIME_IDS)
    .nullable()
    .default(null),
});

export async function GET(request: Request) {
  const url = new URL(request.url);
  const profileId = url.searchParams.get("profile_id");
  if (!profileId || !/^[0-9a-f-]{36}$/i.test(profileId)) {
    return NextResponse.json({ error: "Invalid profile id." }, { status: 400 });
  }
  const prefs = await getKitchenPreferences(profileId);
  return NextResponse.json({
    configured: prefs !== null,
    ...(prefs ?? {
      appliances: [],
      basic_equipment: [],
      cooking_time_preference: null,
    }),
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid body." }, { status: 400 });
  }

  const parsed = preferencesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid preferences payload." },
      { status: 400 }
    );
  }

  const result = await saveKitchenPreferences(parsed.data.profile_id, {
    appliances: parsed.data.appliances,
    basic_equipment: parsed.data.basic_equipment,
    cooking_time_preference: parsed.data.cooking_time_preference,
  });
  return NextResponse.json({ ok: true, stored: result.stored });
}
