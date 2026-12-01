import { z } from "zod";

/**
 * Ingredient recognition result returned by the AI vision service.
 * The AI must not hallucinate: uncertain detections carry low confidence
 * and a note explaining the uncertainty.
 */
export const detectedIngredientSchema = z.object({
  name: z.string().min(1).max(80),
  category: z.string().min(1).max(60),
  quantity_estimate: z.string().min(1).max(60),
  confidence: z.number().min(0).max(1),
  notes: z.string().max(200).default(""),
});

export const ingredientDetectionResultSchema = z.object({
  ingredients: z.array(detectedIngredientSchema),
  image_notes: z
    .string()
    .max(300)
    .default("")
    .describe("Overall notes about image quality or visibility"),
});

export type DetectedIngredient = z.infer<typeof detectedIngredientSchema>;
export type IngredientDetectionResult = z.infer<
  typeof ingredientDetectionResultSchema
>;

/**
 * Ingredient as stored in the user's editable inventory (Feature B).
 */
export const inventoryIngredientSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(80),
  category: z.string().min(1).max(60),
  quantity: z.number().min(0),
  unit: z.string().min(1).max(30),
  expiry_date: z.string().date().nullable(),
  storage_location: z.enum(["refrigerator", "freezer", "pantry", "counter"]),
  is_confirmed: z.boolean(),
  confidence: z.number().min(0).max(1).default(1),
  notes: z.string().max(200).default(""),
});

export type InventoryIngredient = z.infer<typeof inventoryIngredientSchema>;
