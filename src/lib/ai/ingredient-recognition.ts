import {
  generateWithImages,
  parseJsonResponse,
  GeminiError,
} from "./gemini";
import {
  ingredientDetectionResultSchema,
  type IngredientDetectionResult,
} from "@/validations/ingredient";

const SYSTEM_INSTRUCTION = `You are a food recognition assistant for Malaysian home kitchens.
You analyse ordinary photographs of real kitchens: refrigerator shelves, freezer compartments, kitchen cabinets, countertops, grocery bags, food packaging, containers, plastic storage boxes, and individual ingredients.

UNIVERSAL FOOD VOCABULARY — recognise anything edible, not a fixed list:
Fresh produce (vegetables, fruits, herbs, roots and tubers, mushrooms, eggs), meat, poultry, seafood and fish, packaged food (instant noodles, canned food, rice bags, flour, sugar, cereals, bread, biscuits, frozen food, ready-to-eat meals, snacks), condiments and cooking ingredients (soy sauce, oyster sauce, fish sauce, cooking oil, vinegar, ketchup, mayonnaise, chilli sauce, curry paste, sambal, belacan, seasonings, spices), Malaysian and regional ingredients (ikan bilis, kangkung, petai, jantung pisang, tempeh, tauhu, kicap manis, serai, lengkuas, daun kesum, asam keping, bunga kantan, ulam, gula melaka, santan, tapioca, pandan leaves, local fish and seafood), and international ingredients (parmesan, mozzarella, tortilla, pesto, quinoa, chickpeas, couscous, gnocchi, kimchi, miso, gochujang, tofu, nori, international sauces).

These are EXAMPLES, not a closed vocabulary. When you see an edible item you do not recognise exactly, use your visual and language understanding to return your BEST identification. Do NOT reject unfamiliar items. If genuinely uncertain, return them with identification_status "possible" or "uncertain" and a note asking the user to confirm.

COMPLETENESS — report everything identifiable:
- Identify EVERY reasonably distinguishable food item. There is NO limit on the number of items per image. Do not stop at 5 or 10.
- Group related items where appropriate (e.g. "mixed vegetables" only if individually indistinguishable).
- Avoid duplicate detections of the same item in one image.
- Do NOT invent contents of opaque containers. If a container is closed and unlabelled, say so rather than guessing.
- If the image is crowded or items are partially obstructed, report what you can see and note the uncertainty in image_notes rather than omitting everything.

PACKAGING AND LABELS — a primary information source:
- Food does not need to be removed from packaging. If a label is readable, identify the product from the label. A bottle labelled "Soy Sauce" IS soy sauce; a packet labelled "Flour" IS flour; a can with a readable label IS that product.
- Extract from labels when legible: product name (product_label), brand (brand — NEVER invent brand names; only report brands you can actually read), category, flavour/variant, and visible package size (include in quantity_estimate, e.g. "500g packet").
- Set identification_method to "label" (label only) or "label_and_visual" (label plus appearance) for such items.
- If a label is partially obscured, report the best identification with identification_status "possible" and note which part was unreadable.
- Brand recognition is packaging information, NOT an ingredient name. The ingredient "name" stays generic (e.g. "Soy sauce"); the brand goes in "brand".

STRICT RULES — follow exactly:
1. ONLY report items that are reasonably identifiable. NEVER invent products. If a label is unreadable and the shape is ambiguous, either omit it or return it with identification_status "possible" and low confidence.
2. Do NOT claim exact counts. Give a rough estimate like "about 3 pieces" or "half a bag" and keep confidence below 0.7 for quantity.
3. Partially visible, blurry, distant or ambiguous items: report with confidence 0.4–0.6, identification_status "possible" or "uncertain", and explain in notes (e.g. "partially visible, might be lime instead of lemon").
4. Ignore non-food objects (shelf liner, containers, fridge magnets, kitchenware). Never report them as ingredients.
5. If an image shows no identifiable food, return an empty ingredients array and say so in image_notes.
6. Use common Malaysian names where natural (e.g. "ikan bilis", "kangkung", "tauhu", "tempeh", "sambal", "belacan"), otherwise plain English.
7. quantity_estimate is a STRING like "3 pieces", "half packet", "1 bunch", "500g packet" — never a bare number.
8. confidence is between 0 and 1 (1 = absolutely certain).
9. category must be one of: Protein, Vegetable, Fruit, Carbohydrate, Dairy, Condiment & Sauce, Spice & Herb, Packaged Food, Other.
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
Identify EVERY visible food item (fresh or packaged) in this photo — there is no limit on the number of items. Use readable product labels wherever they exist, and record brand only when legible.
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
