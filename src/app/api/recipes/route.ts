import { NextResponse } from "next/server";
import { recipeRequestSchema } from "@/validations/recipe";
import { generateRecipes } from "@/lib/ai/recipe-generation";
import { GeminiError, isConfigured } from "@/lib/ai/gemini";
import { checkRateLimit } from "@/lib/rate-limit";
import { recordUsageEvents, saveRecipes } from "@/lib/supabase/store";

/**
 * POST /api/recipes — generate cuisine-filtered recipe recommendations
 * from confirmed ingredients plus budget / effort / time / style filters.
 */
export async function POST(request: Request) {
  const rate = checkRateLimit("recipes", request);
  if (!rate.ok) {
    return NextResponse.json(
      { error: "Too many recipe requests in a short time. Please wait a moment." },
      { status: 429 }
    );
  }

  if (!isConfigured()) {
    return NextResponse.json(
      { error: "AI service is not configured yet. The owner needs to set the API key." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = recipeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid recipe request. Check your ingredients and preferences." },
      { status: 400 }
    );
  }

  try {
    // Record generation start (session id comes from header if provided).
    const headerSession = request.headers.get("x-session-id");
    await recordUsageEvents([
      {
        event_type: "recipe_generation_started",
        session_id: headerSession,
        event_data: {
          ingredients: parsed.data.ingredients.length,
          cuisine: parsed.data.cuisine,
        },
      },
    ]);

    const result = await generateRecipes(parsed.data);

    // Persist generated recipes as the user's recommendation history.
    await saveRecipes(
      headerSession && /^[0-9a-f-]{36}$/i.test(headerSession) ? headerSession : null,
      result.recipes.map((r) => ({
        recipe_name: r.recipe_name,
        description: r.description,
        cuisine: r.cuisine,
        preparation_time_minutes: r.preparation_time_minutes,
        cooking_time_minutes: r.cooking_time_minutes,
        difficulty: r.difficulty,
        servings: r.servings,
        estimated_cost_rm: r.estimated_cost_rm,
        recipe_data: r,
      }))
    ).catch(() => ({ stored: 0 }));

    await recordUsageEvents([
      {
        event_type: "recipes_generated",
        session_id: headerSession,
        event_data: {
          count: result.recipes.length,
          cuisine: parsed.data.cuisine,
        },
      },
    ]);

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof GeminiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Unexpected recipe error:", err);
    return NextResponse.json(
      { error: "Something went wrong while generating recipes. Please try again." },
      { status: 500 }
    );
  }
}
