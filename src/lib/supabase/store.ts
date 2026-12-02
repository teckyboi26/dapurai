import { getSupabase, isSupabaseConfigured } from "./server";
import { type UsageEventType } from "@/constants";

/**
 * Data access layer. Every function degrades gracefully when Supabase
 * is not configured so the app remains demoable during development.
 */

export interface UsageEventRecord {
  event_type: UsageEventType;
  session_id?: string | null;
  event_data?: Record<string, unknown>;
}

export async function recordUsageEvents(
  events: UsageEventRecord[]
): Promise<{ stored: number }> {
  if (events.length === 0) return { stored: 0 };

  if (!isSupabaseConfigured()) {
    console.log(
      "[usage:dev]",
      events.map((e) => e.event_type).join(", ")
    );
    return { stored: 0 };
  }

  const supabase = getSupabase();

  // Ensure the kitchen session exists before referencing it (FK safety):
  // if the client-supplied session id isn't in the DB, create it silently.
  const sessionIds = [
    ...new Set(events.map((e) => e.session_id).filter(Boolean)),
  ] as string[];
  const knownIds = new Set<string>();
  for (const id of sessionIds) {
    const { data } = await supabase
      .from("kitchen_sessions")
      .select("id")
      .eq("id", id)
      .maybeSingle();
    if (data) {
      knownIds.add(data.id as string);
    } else {
      const { data: created } = await supabase
        .from("kitchen_sessions")
        .insert({ id, status: "active" })
        .select("id")
        .maybeSingle();
      if (created) knownIds.add(created.id as string);
    }
  }

  const rows = events.map((e) => ({
    id: crypto.randomUUID(),
    // Only attach the session id if it actually exists in the DB.
    kitchen_session_id: e.session_id && knownIds.has(e.session_id)
      ? e.session_id
      : null,
    event_type: e.event_type,
    event_data: e.event_data ?? {},
    created_at: new Date().toISOString(),
  }));

  const { error } = await supabase
    .from("usage_events")
    .insert(rows);

  if (error) {
    // Never crash the app over analytics; log and continue.
    console.error("usage_events insert failed:", error.message);
    return { stored: 0 };
  }
  return { stored: rows.length };
}

export async function saveKitchenSession(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("kitchen_sessions")
    .insert({ status: "active" })
    .select("id")
    .single();
  if (error) {
    console.error("kitchen_sessions insert failed:", error.message);
    return null;
  }
  return data?.id ?? null;
}

export async function saveIngredients(
  sessionId: string,
  ingredients: {
    name: string;
    category: string;
    quantity: string;
    storage_location?: string;
    confidence?: number;
    is_confirmed?: boolean;
    expiry_date?: string | null;
  }[]
): Promise<{ stored: number }> {
  if (ingredients.length === 0 || !isSupabaseConfigured()) {
    return { stored: 0 };
  }
  const supabase = getSupabase();
  const rows = ingredients.map((i) => ({
    id: crypto.randomUUID(),
    kitchen_session_id: sessionId,
    name: i.name,
    category: i.category,
    quantity: i.quantity,
    storage_location: i.storage_location ?? "refrigerator",
    confidence: i.confidence ?? 1,
    is_confirmed: i.is_confirmed ?? false,
    expiry_date: i.expiry_date ?? null,
  }));
  const { error } = await supabase.from("ingredients").insert(rows);
  if (error) {
    console.error("ingredients insert failed:", error.message);
    return { stored: 0 };
  }
  return { stored: rows.length };
}

export async function saveRecipes(
  sessionId: string | null,
  recipes: {
    recipe_name: string;
    description: string;
    cuisine: string;
    preparation_time_minutes: number;
    cooking_time_minutes: number;
    difficulty: string;
    servings: number;
    estimated_cost_rm: number;
    recipe_data: unknown;
  }[]
): Promise<{ stored: number }> {
  if (recipes.length === 0 || !isSupabaseConfigured()) {
    return { stored: 0 };
  }
  const supabase = getSupabase();
  const rows = recipes.map((r) => ({
    id: crypto.randomUUID(),
    kitchen_session_id: sessionId,
    recipe_name: r.recipe_name,
    description: r.description,
    cuisine: r.cuisine,
    preparation_time: r.preparation_time_minutes,
    cooking_time: r.cooking_time_minutes,
    difficulty: r.difficulty,
    servings: r.servings,
    estimated_cost_rm: r.estimated_cost_rm,
    recipe_data: r.recipe_data,
  }));
  const { error } = await supabase.from("recipes").insert(rows);
  if (error) {
    console.error("recipes insert failed:", error.message);
    return { stored: 0 };
  }
  return { stored: rows.length };
}

// ---------------------------------------------------------------------------
// KITCHEN PREFERENCES — appliances, basic equipment, cooking time.
// Anonymous-first: profile_id is a client-generated stable UUID.
// ---------------------------------------------------------------------------

export interface KitchenPreferences {
  appliances: string[];
  basic_equipment: string[];
  cooking_time_preference: string | null;
}

/** Ensure a profile row exists for the anonymous id (idempotent). */
async function ensureProfile(profileId: string): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const supabase = getSupabase();
  const { data } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", profileId)
    .maybeSingle();
  if (!data) {
    await supabase.from("profiles").insert({ id: profileId, display_name: "Guest" });
  }
}

export async function saveKitchenPreferences(
  profileId: string,
  prefs: KitchenPreferences
): Promise<{ stored: boolean }> {
  if (!isSupabaseConfigured()) return { stored: false };
  try {
    await ensureProfile(profileId);
    const supabase = getSupabase();
    // Upsert on profile_id — edit-in-place, never duplicates.
    const { error } = await supabase.from("kitchen_preferences").upsert(
      {
        profile_id: profileId,
        appliances: prefs.appliances,
        basic_equipment: prefs.basic_equipment,
        cooking_time_preference: prefs.cooking_time_preference,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "profile_id" }
    );
    if (error) {
      console.error("kitchen_preferences upsert failed:", error.message);
      return { stored: false };
    }
    return { stored: true };
  } catch (err) {
    console.error("kitchen_preferences upsert error:", err);
    return { stored: false };
  }
}

export async function getKitchenPreferences(
  profileId: string
): Promise<KitchenPreferences | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("kitchen_preferences")
    .select("appliances, basic_equipment, cooking_time_preference")
    .eq("profile_id", profileId)
    .maybeSingle();
  if (error || !data) return null;
  return {
    appliances: (data.appliances ?? []) as string[],
    basic_equipment: (data.basic_equipment ?? []) as string[],
    cooking_time_preference: (data.cooking_time_preference ?? null) as string | null,
  };
}

export interface ActivitySummary {
  total_scans: number;
  total_ingredients_detected: number;
  total_recipes_generated: number;
  recipes_selected: number;
  cooking_sessions_started: number;
  total_events: number;
  recent_events: {
    id: string;
    event_type: string;
    created_at: string;
    event_data: Record<string, unknown>;
  }[];
}

export async function getActivitySummary(): Promise<ActivitySummary | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = getSupabase();

  const { data, error } = await supabase
    .from("usage_events")
    .select("id, event_type, created_at, event_data")
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    console.error("usage_events select failed:", error.message);
    return null;
  }

  const events = data ?? [];
  const countBy = (type: UsageEventType) =>
    events.filter((e) => e.event_type === type).length;

  const detectedSum = events
    .filter((e) => e.event_type === "ingredient_detection_completed")
    .reduce(
      (sum, e) =>
        sum +
        (Number(
          (e.event_data as Record<string, unknown>)?.detected ?? 0
        ) || 0),
      0
    );

  return {
    total_scans: countBy("scan_started"),
    total_ingredients_detected: detectedSum,
    total_recipes_generated: events
      .filter((e) => e.event_type === "recipes_generated")
      .reduce(
        (sum, e) =>
          sum +
          (Number(
            (e.event_data as Record<string, unknown>)?.count ?? 0
          ) || 0),
        0
      ),
    recipes_selected: countBy("recipe_selected"),
    cooking_sessions_started: countBy("cooking_started"),
    total_events: events.length,
    recent_events: events.slice(0, 50).map((e) => ({
      id: e.id as string,
      event_type: e.event_type as string,
      created_at: e.created_at as string,
      event_data: (e.event_data ?? {}) as Record<string, unknown>,
    })),
  };
}
