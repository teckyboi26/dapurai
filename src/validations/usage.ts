import { z } from "zod";
import { USAGE_EVENT_TYPES } from "@/constants";

/**
 * Usage event beacon payload (Feature: activity tracking).
 */
export const usageEventSchema = z.object({
  event_type: z.enum(USAGE_EVENT_TYPES),
  session_id: z.string().uuid(),
  event_data: z.record(z.string(), z.unknown()).default({}),
});

export type UsageEvent = z.infer<typeof usageEventSchema>;

export const scanRequestSchema = z.object({
  images: z
    .array(z.string().min(1))
    .min(1)
    .max(5)
    .describe("Base64-encoded images (no data: prefix)"),
  session_id: z.string().uuid(),
  storage_location: z
    .enum(["refrigerator", "freezer", "pantry", "counter"])
    .default("refrigerator"),
});
