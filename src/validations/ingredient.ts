import { z } from "zod";

/**
 * Ingredient recognition result returned by the AI vision service.
 * The AI must not hallucinate: uncertain detections carry low confidence
 * and a note explaining the uncertainty, plus an identification_status
 * that drives the review UI.
 */
export const detectedIngredientSchema = z.object({
  name: z.string().min(1).max(80),
  category: z.string().min(1).max(60),
  quantity_estimate: z.string().min(1).max(60),
  confidence: z.number().min(0).max(1),
  notes: z.string().max(200).default(""),
  /** How the item was identified — labels are a first-class source. */
  identification_method: z
    .enum(["visual", "label", "label_and_visual", "packaging", "context"])
    .default("visual"),
  /** Readable product label text, when present (e.g. "Soy Sauce"). */
  product_label: z.string().max(100).nullable().default(null),
  /** Brand name if legible on the packaging. */
  brand: z.string().max(80).nullable().default(null),
  /** Driving status for the review UI. */
  identification_status: z
    .enum(["identified", "possible", "uncertain"])
    .default("identified"),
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
 * Per-image scan result envelope used by /api/scan. Each image is
 * analysed independently, so one bad photo can never sink the scan.
 */
export const imageScanResultSchema = z.object({
  /** Client-assigned stable image id (not an array index). */
  image_id: z.string().min(1).max(80),
  ok: z.boolean(),
  ingredients: z.array(detectedIngredientSchema).default([]),
  /** Machine-readable failure reason when ok is false. */
  error_code: z
    .enum([
      "unanalysable",
      "unsupported_format",
      "too_large",
      "too_dark",
      "api_capacity",
      "api_error",
    ])
    .nullable()
    .default(null),
  /** Human explanation for the failure, safe to display. */
  error_message: z.string().max(300).nullable().default(null),
  image_notes: z.string().max(300).default(""),
});

export type ImageScanResult = z.infer<typeof imageScanResultSchema>;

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
