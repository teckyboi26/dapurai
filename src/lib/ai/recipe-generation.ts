import { generateStructuredText, parseJsonResponse, GeminiError } from "./gemini";
import {
  recipeRecommendationResultSchema,
  type RecipeRequest,
  type RecipeRecommendationResult,
} from "@/validations/recipe";
import { EFFORT_LEVELS } from "@/constants";

const SYSTEM_INSTRUCTION = `You are DapurAI, a Malaysian home-cooking expert.
You recommend realistic home recipes based on ingredients the user already has.

RULES — follow exactly:
1. Recommend exactly 5 recipes (unless the schema says otherwise).
2. STRONGLY prioritise recipes that use the user's available ingredients. The best recipe uses ONLY what they have.
3. For each recipe, list available_ingredients (from the user's list, with sensible quantities for the servings) and missing_ingredients (what they'd need to buy).
4. ingredient_match_percentage: the percentage of the recipe's ingredients the user already has. Be honest, do not inflate.
5. Recipe names use real Malaysian / Asian home dishes when ingredients fit: nasi goreng variations, mee goreng, telur dadar, sambal dishes, ayam goreng berempah, sayur goreng, sup, kuih-style quick bites, Western simple dishes if ingredients clearly fit.
6. estimated_cost_rm is the estimated cost of MISSING ingredients only (the extra shopping), in Malaysian Ringgit, based on typical Malaysian grocery prices. It is an estimate — set cost_is_estimated to true and cost_note to explain it is approximate. If there are no missing ingredients, estimated_cost_rm is 0.
7. Instructions: 4–12 clear steps, logically ordered, each one actionable sentence. Metric measurements. Assume a basic Malaysian home kitchen.
8. equipment: only common items (wok, pot, pan, rice cooker, spatula, knife, cutting board...).
9. preparation_time_minutes and cooking_time_minutes must be realistic for the difficulty and servings.
10. If an ingredient in the expiring_soon list is present, prioritise recipes that use it.
11. Never invent food safety claims, nutrition claims or exact shop prices.
12. If budget_rm is given, prefer recipes whose missing-ingredient cost stays within it, and say in the summary if none fit.
13. If effort level is "bare-minimum": simple one-pot / few-step recipes under 20 minutes total. "easy": 3–5 main steps. "adventurous": can be elaborate.
14. If max_total_time_minutes is given, total (prep + cooking) time must not exceed it.
15. Respond ONLY with valid JSON matching the requested schema. No markdown.`;

function buildUserPrompt(request: RecipeRequest): string {
  const ingredientsList = request.ingredients
    .map((i) => `- ${i.name} (${i.category}), ${i.quantity}`)
    .join("\n");

  const effort =
    EFFORT_LEVELS.find((e) => e.id === request.effort)?.label ?? null;

  const lines: string[] = [
    "My available ingredients:",
    ingredientsList || "(none)",
  ];

  if (request.expiring_soon.length > 0) {
    lines.push(
      `\nIngredients expiring soon (prioritise recipes that use these): ${request.expiring_soon.join(", ")}`
    );
  }
  if (request.effort) {
    lines.push(`\nPreferred cooking effort: ${effort}`);
  }
  if (request.max_total_time_minutes) {
    lines.push(`\nMaximum total time (prep + cooking): ${request.max_total_time_minutes} minutes`);
  }
  if (request.budget_rm !== null) {
    lines.push(`\nBudget for additional purchases: RM${request.budget_rm}`);
  }
  if (request.equipment.length > 0) {
    lines.push(`\nMy cooking equipment: ${request.equipment.join(", ")}`);
  }
  lines.push(`\nServings needed: ${request.servings}`);
  lines.push(
    "\nRecommend 5 recipes as JSON matching the agreed schema. Order them: best match first."
  );
  return lines.join("\n");
}

/**
 * Reshape loosely-structured model output into the schema shape:
 * - missing fields get sensible defaults
 * - string instructions become a single-step array
 * - string ingredient entries become { name, quantity }
 */
function normaliseRecipes(input: unknown): unknown {
  if (!input || typeof input !== "object") return input;
  const obj = input as Record<string, unknown>;
  if (!Array.isArray(obj.recipes)) return input;

  obj.recipes = obj.recipes.map((r) => {
    if (!r || typeof r !== "object") return r;
    const recipe = r as Record<string, unknown>;
    const out: Record<string, unknown> = { ...recipe };

    // instructions: allow single string → single-step array
    if (typeof out.instructions === "string") {
      out.instructions = out.instructions
        .split(/(?<=[.!?])\s+/)
        .map((s: string) => s.trim())
        .filter((s: string) => s.length > 0);
    } else if (Array.isArray(out.instructions)) {
      out.instructions = out.instructions
        .filter((s: unknown) => typeof s === "string" && s.trim().length > 0)
        .map((s: string) => s.trim());
    }

    // ingredients arrays of strings → object form
    for (const key of ["available_ingredients", "missing_ingredients"]) {
      const val = out[key];
      if (Array.isArray(val)) {
        out[key] = val
          .filter((item) => item !== null && item !== undefined)
          .map((item) => {
            if (typeof item === "string") {
              const s = item.trim();
              if (!s) return null;
              // try "2 cups rice" → quantity + name
              const m = s.match(/^([\d./\-\s]+(?:\s?tbsp|\s?tsp|\s?cups?|\s?pieces?|\s?cloves?|\s?g|\s?kg|\s?ml|\s?l|\s?bunch(es)?|\s?packet|\s?slices?|\s?handful)?)+\s+(.+)$/i);
              if (m && m[1] && m[1].trim().length > 0 && m[2]) {
                return { name: m[2].trim(), quantity: m[1].trim() };
              }
              return { name: s, quantity: "to taste" };
            }
            if (typeof item === "object") {
              const objItem = item as Record<string, unknown>;
              if (!objItem.name || typeof objItem.name !== "string") return null;
              return {
                name: objItem.name,
                quantity:
                  typeof objItem.quantity === "string" && objItem.quantity.trim()
                    ? objItem.quantity
                    : "to taste",
                estimated_price_rm:
                  typeof objItem.estimated_price_rm === "number"
                    ? objItem.estimated_price_rm
                    : null,
              };
            }
            return null;
          })
          .filter((item) => item !== null);
      }
    }

    // Defaults for commonly-omitted fields.
    if (out.cooking_time_minutes === undefined) out.cooking_time_minutes = 0;
    if (out.preparation_time_minutes === undefined) out.preparation_time_minutes = 10;
    if (out.servings === undefined) out.servings = 2;
    if (out.estimated_cost_rm === undefined) out.estimated_cost_rm = 0;
    if (out.ingredient_match_percentage === undefined) out.ingredient_match_percentage = 50;
    if (out.tips === undefined) out.tips = [];
    if (out.equipment === undefined) out.equipment = [];
    if (out.missing_ingredients === undefined) out.missing_ingredients = [];
    if (out.available_ingredients === undefined) out.available_ingredients = [];

    return out;
  });

  return obj;
}

/**
 * Generate recipe recommendations from confirmed ingredients.
 * Returns Zod-validated structured data; throws GeminiError on failure.
 */
export async function generateRecipes(
  request: RecipeRequest
): Promise<RecipeRecommendationResult> {
  const raw = await generateStructuredText({
    prompt: buildUserPrompt(request),
    systemInstruction: SYSTEM_INSTRUCTION,
    temperature: 0.5,
  });

  let parsed: unknown;
  try {
    parsed = parseJsonResponse(raw);
  } catch {
    throw new GeminiError("The AI response could not be read. Please try again.", 502);
  }

  // Models sometimes return a bare array instead of { recipes: [...] }.
  if (Array.isArray(parsed)) {
    parsed = { recipes: parsed };
  }

  // Normalise loosely-shaped model output into the strict schema shape
  // before validation — smaller models omit fields or use simpler types.
  parsed = normaliseRecipes(parsed);

  const result = recipeRecommendationResultSchema.safeParse(parsed);
  if (!result.success) {
    console.error("Recipe generation failed schema validation:", result.error.message);
    throw new GeminiError(
      "The AI returned recipes in an unexpected format. Please try again.",
      502
    );
  }
  return result.data;
}
