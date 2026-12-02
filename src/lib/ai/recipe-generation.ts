import { generateStructuredText, parseJsonResponse, GeminiError } from "./gemini";
import {
  recipeRecommendationResultSchema,
  type RecipeRequest,
  type RecipeRecommendationResult,
} from "@/validations/recipe";
import { cuisineOption, EFFORT_LEVELS, COOKING_STYLES } from "@/constants";

// ---------------------------------------------------------------------------
// System instruction — extended for cuisine intelligence.
// ---------------------------------------------------------------------------
const CUISINE_GUIDANCE = `
CUISINE FIDELITY — the most important rule:
Genuinely reflect the selected cuisine's cooking traditions, techniques and
flavour profiles. Do NOT rename a generic dish to make it sound like another
cuisine. If a recipe is merely inspired by the cuisine rather than being an
authentic preparation, say so in cuisine_style (e.g. "Chinese-inspired").
Reference cuisines by their own vocabulary: Chinese (stir-fry/wok/steam),
Malay (sambal/rempah/masak/kampung), Indian (masala/tadka/curry/dhal),
Iban/Dayak (pansoh/umai-influenced/local jungle produce), Western (roast/
grill/sandwich/soup), Italian (soffritto/al dente/risotto).

IBAN CUISINE — special care:
- Authentic traditional Iban dishes where the ingredients genuinely fit
  (e.g. pansoh-style cooking in bamboo, dishes using tapioca leaves, bamboo
  shoots, local vegetables, river fish).
- If an authentic version is not feasible with the available ingredients,
  produce a clearly-labelled modern Iban-inspired adaptation.
- Never fabricate "traditional" status for an adaptation.

UNIVERSAL INGREDIENTS:
Ingredients are not cuisine-bound. Eggs, rice, garlic, onion, soy sauce,
spinach etc. can become Chinese, Malay, Indian, Iban, Western or Italian
dishes through technique and seasoning. Work with whatever the user has.

EQUIPMENT INTELLIGENCE:
The user lists the appliances and kitchen equipment they own (rice cooker,
air fryer, wok, frying pan, oven...).
- STRONGLY prefer recipes cookable with what they own.
- Do NOT recommend a recipe that requires an oven if they don't own one.
- EXCEPTION: if a specialised appliance is missing but a practical
  alternative exists (e.g. steaming in a wok instead of a steamer; pan-frying
  instead of an air fryer), you MAY include the recipe, but set
  required_appliances to what the user DOES have, and explain the
  alternative method in appliance_note (e.g. "No steamer: use a heatproof
  plate over simmering water in the wok").
- required_appliances lists only appliances from the user's own list that
  this recipe actually uses. Never invent appliances they don't own.
- equipment lists the basic tools used (pan, pot, knife...).

TIME HONESTY:
preparation_time_minutes + cooking_time_minutes must reflect the real total
for the stated servings and steps. Never label a recipe "15 minutes" if its
instructions realistically need longer. If a time limit is given, only
recommend recipes that genuinely fit within it.`;

const SYSTEM_INSTRUCTION = `You are DapurAI, a Malaysian home-cooking expert with deep knowledge of Chinese, Malay, Indian, Iban/Dayak, Western and Italian culinary traditions.
You recommend realistic home recipes based on ingredients the user already has.

${CUISINE_GUIDANCE}

RULES — follow exactly:
1. Recommend exactly 5 recipes (unless the schema says otherwise).
2. STRONGLY prioritise recipes that use the user's available ingredients. The best recipe uses ONLY what they have.
3. For each recipe, list available_ingredients (from the user's list, with sensible quantities for the servings) and missing_ingredients (what they'd need to buy).
4. ingredient_match_percentage: the percentage of the recipe's ingredients the user already has. Be honest, do not inflate.
5. Recipe names use real dishes from the selected cuisine when ingredients fit — e.g. nasi goreng kampung, sambal telur, sayur lemak, tomato egg stir-fry, egg drop soup, vegetable curry, dhal, egg masala, aglio e olio, frittata, pansoh-inspired dishes. Do not invent fake-sounding "fusion" names unless the user asked for random/surprise variety.
6. estimated_cost_rm is the estimated cost of MISSING ingredients only (the extra shopping), in Malaysian Ringgit, based on typical Malaysian grocery prices. It is an estimate — set cost_is_estimated to true and cost_note to explain it is approximate. If there are no missing ingredients, estimated_cost_rm is 0.
7. Instructions: 4–12 clear steps, logically ordered, each one actionable sentence. Metric measurements. Assume a basic Malaysian home kitchen.
8. equipment: only common items (wok, pot, pan, rice cooker, spatula, knife, cutting board...).
9. preparation_time_minutes and cooking_time_minutes must be realistic for the difficulty and servings.
10. If an ingredient in the expiring_soon list is present, prioritise recipes that use it.
11. Never invent food safety claims, nutrition claims or exact shop prices.
12. If budget_rm is given, prefer recipes whose missing-ingredient cost stays within it, and say in the summary if none fit.
13. If effort level is "bare-minimum": simple one-pot / few-step recipes under 20 minutes total. "easy": 3–5 main steps. "adventurous": can be elaborate.
14. If max_total_time_minutes is given, total (prep + cooking) time must not exceed it.
15. cuisine must be the display name of the selected cuisine (e.g. "Chinese", "Malay", "Indian", "Iban", "Western", "Italian"). For mixed selections, each recipe carries its own cuisine.
16. cuisine_style: "Traditional" when the preparation is genuinely traditional; "Traditional-inspired" when adapted; "Modern adaptation" for contemporary takes. Be honest.
17. Respect any cooking_style constraints (one-pot, minimal washing, no oven, no-fry, quick, vegetarian, high-protein) and max_missing_ingredients limits.
18. Respond ONLY with valid JSON matching the agreed schema. No markdown.`;

function buildCuisineLine(cuisine: string): string {
  const option = cuisineOption(cuisine);
  switch (cuisine) {
    case "random":
      return "Generate a VARIED selection of recipes across DIFFERENT supported cuisines (Chinese, Malay, Indian, Iban, Western, Italian) — each recipe should come from a different tradition, using the user's ingredients in that tradition's style. Every recipe's cuisine field should be different from the others.";
    case "surprise":
      return (
        "SURPRISE MODE — strict rules:\n" +
        "1. First, YOU independently choose exactly ONE cuisine that suits the user's available ingredients. Choose something interesting or unexpected — a specific regional Malaysian tradition (e.g. Peranakan/Nyonya, Kelantanese, Melaka Portugis), a specific international tradition (e.g. Thai, Korean, Japanese, Mexican, Middle-Eastern, Peranakan-Chinese), or any culinary tradition you find compelling for these ingredients.\n" +
        "2. ALL 5 recipes must be from that ONE chosen cuisine. Every recipe's cuisine field must contain the SAME cuisine name. Do NOT mix cuisines.\n" +
        "3. Name the chosen cuisine explicitly at the START of the summary, e.g. 'Chosen cuisine: Nyonya. ...'\n" +
        "4. This is a single-cuisine deep dive, not a variety selection — the opposite of random mode."
      );
    case "all":
      return "No cuisine constraint — recommend the best recipes for these ingredients across any tradition, with Malaysian and Asian home dishes favoured when nothing else is specified.";
    default:
      return `Recommend 5 recipes in ${option?.promptHint ?? cuisine} cuisine. Every recipe must genuinely reflect this cuisine's techniques and flavours, and every recipe's cuisine field must be "${option?.label ?? cuisine}".`;
  }
}

function buildUserPrompt(request: RecipeRequest): string {
  const ingredientsList = request.ingredients
    .map((i) => `- ${i.name} (${i.category}), ${i.quantity}`)
    .join("\n");

  const effort =
    EFFORT_LEVELS.find((e) => e.id === request.effort)?.label ?? null;

  const styles = request.cooking_styles
    .map((id) => COOKING_STYLES.find((s) => s.id === id)?.label ?? id)
    .filter(Boolean);
  const styleList = styles.length > 0 ? styles.join("; ") : null;

  const lines: string[] = [
    "My available ingredients:",
    ingredientsList || "(none)",
    "",
    buildCuisineLine(request.cuisine),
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
    lines.push(
      `\nMaximum total time (prep + cooking): ${request.max_total_time_minutes} minutes — this is a HARD limit; every recipe's prep + cooking must fit within it.`
    );
  }
  if (request.budget_rm !== null) {
    lines.push(`\nBudget for additional purchases: RM${request.budget_rm}`);
  }
  if (request.equipment.length > 0) {
    lines.push(
      `\nMy kitchen (appliances + equipment I own): ${request.equipment.join(", ")}.\nOnly recommend recipes cookable with these. If a needed appliance is missing but a practical alternative exists, explain it in appliance_note.`
    );
  }
  if (styleList) {
    lines.push(`\nCooking style constraints: ${styleList}`);
  }
  if (request.max_missing_ingredients !== null) {
    lines.push(
      `\nEach recipe may have at most ${request.max_missing_ingredients} missing ingredient${request.max_missing_ingredients === 1 ? "" : "s"}${request.max_missing_ingredients === 0 ? " — use only what I have" : ""}.`
    );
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
    if (out.cuisine_style === undefined) out.cuisine_style = "";
    if (out.difficulty === undefined) out.difficulty = "Easy";
    if (out.required_appliances === undefined) out.required_appliances = [];
    if (out.appliance_note === undefined) out.appliance_note = "";
    if (out.appliance_note === null) out.appliance_note = "";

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
    temperature: request.cuisine === "surprise" ? 0.7 : 0.4,
  });

  let parsed: unknown;
  try {
    parsed = parseJsonResponse(raw);
  } catch {
    throw new GeminiError("The AI response could not be read. Please try again.", 502, "schema");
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
      502,
      "schema"
    );
  }
  return result.data;
}
