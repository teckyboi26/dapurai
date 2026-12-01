// Full end-to-end test: scan (real AI) → recipes (real AI) → check Supabase.
import { readFileSync } from "node:fs";

const env = readFileSync(".env.local", "utf8");
const SUPA_URL = env.match(/^NEXT_PUBLIC_SUPABASE_URL=(.+)$/m)[1].trim();
const SUPA_KEY = env.match(/^SUPABASE_SERVICE_ROLE_KEY=(.+)$/m)[1].trim();
const b64 = readFileSync("test-food.jpg").toString("base64");
const sessionId = "a1b2c3d4-e5f6-1789-a012-3456789abcd0";

async function main() {
  // 1. SCAN
  console.log("=== 1. SCAN ===");
  const scanRes = await fetch("http://localhost:3000/api/scan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ images: [b64], session_id: sessionId }),
  });
  const scan = await scanRes.json();
  console.log("status:", scanRes.status);
  if (!scanRes.ok) {
    console.log("error:", scan.error);
    process.exit(1);
  }
  for (const ing of scan.ingredients.slice(0, 8)) {
    console.log(
      `  - ${ing.name} (${ing.category}), ${ing.quantity_estimate}, conf ${ing.confidence}`
    );
  }

  // 2. RECIPES
  console.log("=== 2. RECIPES ===");
  const ingredients = scan.ingredients.map((i) => ({
    name: i.name,
    category: i.category,
    quantity: i.quantity_estimate,
  }));
  const recipeRes = await fetch("http://localhost:3000/api/recipes", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-session-id": sessionId },
    body: JSON.stringify({ ingredients, servings: 2 }),
  });
  const recipes = await recipeRes.json();
  console.log("status:", recipeRes.status);
  if (!recipeRes.ok) {
    console.log("error:", recipes.error);
    process.exit(1);
  }
  for (const r of recipes.recipes) {
    console.log(
      `  - ${r.recipe_name} [${r.cuisine}] ${r.difficulty}, ${r.preparation_time_minutes + r.cooking_time_minutes}min, ~RM${r.estimated_cost_rm}, ${r.ingredient_match_percentage}% match, missing: ${r.missing_ingredients.map((m) => m.name).join(", ") || "none"}`
    );
  }

  // 3. DATABASE CHECK
  console.log("=== 3. SUPABASE ===");
  const { createClient } = await import("@supabase/supabase-js");
  const sb = createClient(SUPA_URL, SUPA_KEY);

  const events = await sb
    .from("usage_events")
    .select("event_type, event_data")
    .order("created_at", { ascending: false })
    .limit(10);
  console.log("events:", (events.data ?? []).map((e) => e.event_type).join(", "));

  const sessions = await sb.from("kitchen_sessions").select("id, status").limit(3);
  console.log("sessions:", sessions.data?.length ?? 0);

  const ings = await sb.from("ingredients").select("name, category, is_confirmed").limit(10);
  console.log("ingredients stored:", ings.data?.length ?? 0);

  const recs = await sb.from("recipes").select("recipe_name, cuisine").limit(10);
  console.log("recipes stored:", recs.data?.length ?? 0);

  console.log("=== E2E COMPLETE ===");
}

main().catch((e) => {
  console.log("TEST ERROR:", e.message);
  process.exit(1);
});
