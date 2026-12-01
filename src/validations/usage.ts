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
    .array(
      z.object({
        /** Stable client-assigned id — never an array index. */
        id: z.string().min(1).max(80),
        /** Base64 image payload without the data: prefix. */
        base64: z.string().min(1),
        /** Actual MIME type of this image (not assumed). */
        mime_type: z.enum(["image/jpeg", "image/png", "image/webp"]),
      })
    )
    .min(1)
    .max(5)
    .describe("Images to scan, each with a stable id and real MIME type"),
  session_id: z.string().uuid(),
  storage_location: z
    .enum(["refrigerator", "freezer", "pantry", "counter"])
    .default("refrigerator"),
});

export type ScanRequest = z.infer<typeof scanRequestSchema>;
