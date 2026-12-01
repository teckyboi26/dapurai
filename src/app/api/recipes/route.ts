import { NextResponse } from "next/server";
import { recipeRequestSchema } from "@/validations/recipe";
import { generateRecipes } from "@/lib/ai/recipe-generation";
import { GeminiError, isConfigured } from "@/lib/ai/gemini";
import { checkRateLimit } from "@/lib/rate-limit";

/**
 * POST /api/recipes — generate recipe recommendations from
 * confirmed ingredients plus budget / effort / time preferences.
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
    const result = await generateRecipes(parsed.data);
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
