import {
  generateWithImages,
  parseJsonResponse,
  GeminiError,
} from "./gemini";
import {
  ingredientDetectionResultSchema,
  type IngredientDetectionResult,
} from "@/validations/ingredient";

const SYSTEM_INSTRUCTION = `You are a food ingredient recognition assistant for Malaysian home kitchens.
You analyse photographs of refrigerators, pantry shelves, kitchen counters or individual ingredients.

STRICT RULES — follow exactly:
1. ONLY report ingredients that are clearly visible in the images. NEVER invent or guess ingredients.
2. Do NOT claim exact counts. Give a rough estimate like "about 3 pieces" or "half a bag" and keep confidence below 0.7 for quantity.
3. If an item is partially visible, blurry, distant or ambiguous, still report it if it is reasonably identifiable, but set confidence to 0.4–0.6 and explain in notes (e.g. "partially visible, might be lime instead of lemon").
4. If an image shows no food at all, return an empty ingredients array and explain in image_notes.
5. Use common Malaysian names where natural (e.g. "ikan bilis", "kangkung", "tauhu", "tempeh", "sambal", "belacan"), otherwise plain English.
6. quantity_estimate is a STRING like "3 pieces", "half packet", "1 bunch" — never a bare number.
7. confidence is between 0 and 1 (1 = absolutely certain).
8. category must be one of: Protein, Vegetable, Fruit, Carbohydrate, Dairy, Condiment & Sauce, Spice & Herb, Other.
9. Respond ONLY with valid JSON matching the requested schema. No markdown, no explanations outside JSON.`;

export interface RecogniseIngredientsInput {
  images: { mimeType: string; base64: string }[];
}

/**
 * Recognise ingredients in kitchen photos using Gemini Vision.
 * Returns Zod-validated structured data; throws GeminiError on failure.
 */
export async function recogniseIngredients(
  input: RecogniseIngredientsInput
): Promise<IngredientDetectionResult> {
  const prompt = `Analyse the attached ${input.images.length === 1 ? "photo" : `${input.images.length} photos`} of a kitchen.
Identify every visible food ingredient across all photos (deduplicate across photos).
Return JSON: { "ingredients": [ { "name": string, "category": string, "quantity_estimate": string, "confidence": number, "notes": string } ], "image_notes": string }`;

  const raw = await generateWithImages({
    images: input.images,
    prompt,
    systemInstruction: SYSTEM_INSTRUCTION,
    temperature: 0.1,
  });

  let parsed: unknown;
  try {
    parsed = parseJsonResponse(raw);
  } catch {
    throw new GeminiError("The AI response could not be read. Please try scanning again.", 502);
  }

  const result = ingredientDetectionResultSchema.safeParse(parsed);
  if (!result.success) {
    // Log the validation issue server-side for debugging; never expose internals.
    console.error("Ingredient detection failed schema validation:", result.error.message);
    throw new GeminiError(
      "The AI returned results in an unexpected format. Please try scanning again.",
      502
    );
  }
  return result.data;
}
