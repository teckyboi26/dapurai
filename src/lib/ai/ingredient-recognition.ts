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
You analyse ordinary photographs of real kitchens: refrigerator shelves, freezer compartments, kitchen cabinets, countertops, grocery bags, food packaging, containers, plastic storage boxes, and individual ingredients.

WHAT TO IDENTIFY — food items only:
- Fresh produce (vegetables, fruits, herbs, eggs)
- Packaged goods: canned food, bottled and jarred products (sauces, condiments, oil), packet noodles, rice bags, flour, sugar, spices
- Dairy, drinks, leftovers in containers, frozen food
- Do NOT try to classify the storage area itself (fridge vs cabinet). Focus on the food.

PACKAGING IS NOT A BARRIER — labels are a primary information source:
- If a product label is clearly readable, identify the product from the label. A bottle labelled "Soy Sauce" IS soy sauce. A packet labelled "Flour" IS flour. A can with a readable label is that product. Instant noodle packets, rice bags and sauce bottles should be identified from their labels even when the food itself is not visible.
- Record the readable label text in product_label, and the brand in brand if legible.
- Set identification_method to "label" (label only) or "label_and_visual" (label plus appearance) for such items.
- If a label is present but NOT readable, fall back to visual/contextual identification with lower confidence and identification_status "possible" (e.g. "Possible soy sauce - please confirm").

STRICT RULES — follow exactly:
1. ONLY report items that are reasonably identifiable. NEVER invent products. If a label is unreadable and the shape is ambiguous, either omit it or return it with identification_status "possible" and low confidence.
2. Do NOT claim exact counts. Give a rough estimate like "about 3 pieces" or "half a bag" and keep confidence below 0.7 for quantity.
3. Partially visible, blurry, distant or ambiguous items: report with confidence 0.4–0.6, identification_status "possible" or "uncertain", and explain in notes (e.g. "partially visible, might be lime instead of lemon").
4. Ignore non-food objects (shelf liner, containers, fridge magnets, kitchenware). Never report them as ingredients.
5. If an image shows no identifiable food, return an empty ingredients array and say so in image_notes.
6. Use common Malaysian names where natural (e.g. "ikan bilis", "kangkung", "tauhu", "tempeh", "sambal", "belacan"), otherwise plain English.
7. quantity_estimate is a STRING like "3 pieces", "half packet", "1 bunch" — never a bare number.
8. confidence is between 0 and 1 (1 = absolutely certain).
9. category must be one of: Protein, Vegetable, Fruit, Carbohydrate, Dairy, Condiment & Sauce, Spice & Herb, Other.
10. identification_status: "identified" (sure), "possible" (likely, user should confirm), "uncertain" (low confidence guess).
11. Respond ONLY with valid JSON matching the requested schema. No markdown, no explanations outside JSON.`;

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
Identify every visible food item (fresh or packaged) across all photos. Use readable product labels wherever they exist.
Return JSON: { "ingredients": [ { "name": string, "category": string, "quantity_estimate": string, "confidence": number, "notes": string, "identification_method": "visual" | "label" | "label_and_visual" | "packaging" | "context", "product_label": string | null, "brand": string | null, "identification_status": "identified" | "possible" | "uncertain" } ], "image_notes": string }`;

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
    throw new GeminiError("The AI response could not be read. Please try scanning again.", 502, "schema");
  }

  const result = ingredientDetectionResultSchema.safeParse(parsed);
  if (!result.success) {
    // Log the validation issue server-side for debugging; never expose internals.
    console.error("Ingredient detection failed schema validation:", result.error.message);
    throw new GeminiError(
      "The AI returned results in an unexpected format. Please try scanning again.",
      502,
      "schema"
    );
  }
  return result.data;
}
