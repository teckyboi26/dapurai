import { NextResponse } from "next/server";
import { scanRequestSchema } from "@/validations/usage";
import { recogniseIngredients } from "@/lib/ai/ingredient-recognition";
import { GeminiError, isConfigured } from "@/lib/ai/gemini";
import { IMAGE_CONSTRAINTS } from "@/constants";
import { checkRateLimit } from "@/lib/rate-limit";
import { recordUsageEvents, saveIngredients, saveKitchenSession } from "@/lib/supabase/store";
import type { ImageScanResult } from "@/validations/ingredient";

/**
 * POST /api/scan — recognise ingredients in uploaded kitchen photos.
 *
 * Each image is analysed independently: a failed photo gets its own
 * error report and never invalidates the successful ones. Images are
 * sent to Gemini as base64 and never stored.
 */
export async function POST(request: Request) {
  // Simple in-memory rate limit: 5 scan calls per minute per session.
  const rate = checkRateLimit("scan", request);
  if (!rate.ok) {
    return NextResponse.json(
      { error: "Too many scans in a short time. Please wait a moment." },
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

  const parsed = scanRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid scan request. Please check your photos and try again." },
      { status: 400 }
    );
  }

  const { images, storage_location } = parsed.data;

  // Validate image sizes before calling the AI — base64 inflates bytes
  // by ~4/3, so decode the real byte count from the string length.
  const oversized = images.some(
    (img) => img.base64.length * 0.75 > IMAGE_CONSTRAINTS.maxSizeBytes
  );
  if (oversized) {
    return NextResponse.json(
      { error: `One of your photos is too large. Maximum ${IMAGE_CONSTRAINTS.maxSizeBytes / (1024 * 1024)} MB per photo.` },
      { status: 413 }
    );
  }

  // Record the scan event before the (potentially slow) AI call.
  await recordUsageEvents([
    {
      event_type: "scan_started",
      session_id: parsed.data.session_id,
      event_data: { images: images.length, storage_location },
    },
  ]).catch(() => undefined);

  // --- Per-image analysis, bounded concurrency ---------------------------
  // Images are independent: analyse them in parallel (2 at a time —
  // enough to halve wall-clock time without hammering the provider's
  // rate limits). A failed image gets its own error; capacity/quota/
  // config failures fail the whole request fast.
  const CONCURRENCY = 2;
  const results: ImageScanResult[] = new Array(images.length);
   
  let hardFailure: GeminiError | null = null as GeminiError | null;
  let aborted = false;

  const analyseOne = async (img: (typeof images)[number], index: number) => {
    if (aborted) {
      results[index] = {
        image_id: img.id,
        ok: false,
        ingredients: [],
        error_code: "api_error",
        error_message: "Skipped — the AI service became unavailable.",
        image_notes: "",
      };
      return;
    }
    try {
      const result = await recogniseIngredients({
        images: [{ mimeType: img.mime_type, base64: img.base64 }],
      });
      results[index] = {
        image_id: img.id,
        ok: true,
        ingredients: result.ingredients,
        image_notes: result.image_notes,
        error_code: null,
        error_message: null,
      };
    } catch (err) {
      if (err instanceof GeminiError) {
        if (err.code === "capacity" || err.code === "quota" || err.code === "config") {
          if (!hardFailure) hardFailure = err;
          aborted = true;
          results[index] = {
            image_id: img.id,
            ok: false,
            ingredients: [],
            error_code: "api_error",
            error_message: "Skipped — the AI service became unavailable.",
            image_notes: "",
          };
          return;
        }
        results[index] = {
          image_id: img.id,
          ok: false,
          ingredients: [],
          error_code: "api_error",
          error_message: err.message,
          image_notes: "",
        };
      } else {
        console.error("Unexpected scan error for image", img.id, err);
        results[index] = {
          image_id: img.id,
          ok: false,
          ingredients: [],
          error_code: "api_error",
          error_message: "This photo could not be analysed.",
          image_notes: "",
        };
      }
    }
  };

  // Bounded-concurrency pool: starts up to CONCURRENCY tasks, feeds the
  // next as each finishes. Order in `results` is preserved by index.
  const queue = images.map((img, i) => ({ img, i }));
  const workers = Array.from({ length: Math.min(CONCURRENCY, images.length) }, async () => {
    while (queue.length > 0 && !aborted) {
      const next = queue.shift();
      if (!next) break;
      await analyseOne(next.img, next.i);
    }
  });
  await Promise.all(workers);

  if (hardFailure) {
    return NextResponse.json(
      { error: hardFailure.message },
      { status: hardFailure.status }
    );
  }

  // Merge successful detections into one inventory.
  // Deduplicate across photos by name — this collapses the same product
  // seen in two shots, which is what "consolidate into one inventory"
  // requires. Distinct products with different names stay separate.
  // Separate physical units of the same product (two soy sauce bottles)
  // share an inventory entry; their combined quantity is noted.
  const byName = new Map<string, (typeof results)[number]["ingredients"][number]>();
  const imageNotes: string[] = [];
  for (const r of results) {
    if (!r.ok) continue;
    for (const ing of r.ingredients) {
      const key = ing.name.trim().toLowerCase();
      const existing = byName.get(key);
      if (!existing) {
        byName.set(key, ing);
      } else if (ing.confidence > existing.confidence) {
        // Keep the higher-confidence detection; combine quantity hints.
        byName.set(key, {
          ...ing,
          notes: [existing.notes, ing.notes].filter(Boolean).join(" · ").slice(0, 200),
        });
      } else if (
        existing.quantity_estimate !== ing.quantity_estimate &&
        !existing.notes.includes(ing.quantity_estimate)
      ) {
        // Same item seen twice with different quantities — note both.
        byName.set(key, {
          ...existing,
          notes: `${existing.notes}${existing.notes ? " · " : ""}also seen: ${ing.quantity_estimate}`.slice(0, 200),
        });
      }
    }
    if (r.image_notes) imageNotes.push(r.image_notes);
  }
  const mergedIngredients = Array.from(byName.values());

  // Persist detected ingredients (without images) for the audit trail.
  const kitchenSessionId = await saveKitchenSession().catch(() => null);
  if (kitchenSessionId && mergedIngredients.length > 0) {
    await saveIngredients(kitchenSessionId, mergedIngredients.map((i) => ({
      name: i.name,
      category: i.category,
      quantity: i.quantity_estimate,
      storage_location,
      confidence: i.confidence,
      is_confirmed: false,
    }))).catch(() => undefined);
  }

  if (mergedIngredients.length > 0 || results.some((r) => r.ok)) {
    await recordUsageEvents([
      {
        event_type: "ingredient_detection_completed",
        session_id: parsed.data.session_id,
        event_data: {
          detected: mergedIngredients.length,
          images_ok: results.filter((r) => r.ok).length,
          images_failed: results.filter((r) => !r.ok).length,
        },
      },
    ]).catch(() => undefined);
  }

  return NextResponse.json({
    results,
    ingredients: mergedIngredients,
    image_notes: imageNotes.join(" "),
    storage_location,
  });
}
