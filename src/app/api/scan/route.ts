import { NextResponse } from "next/server";
import { scanRequestSchema } from "@/validations/usage";
import { recogniseIngredients } from "@/lib/ai/ingredient-recognition";
import { GeminiError, isConfigured } from "@/lib/ai/gemini";
import { IMAGE_CONSTRAINTS } from "@/constants";
import { checkRateLimit } from "@/lib/rate-limit";

/**
 * POST /api/scan — recognise ingredients in uploaded kitchen photos.
 * Images arrive as base64, are sent to Gemini, and are never stored.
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

  // Validate image sizes before calling the AI.
  const oversized = images.some((b64) => b64.length * 0.75 > IMAGE_CONSTRAINTS.maxSizeBytes);
  if (images.length > IMAGE_CONSTRAINTS.maxFiles || oversized) {
    return NextResponse.json(
      { error: "Too many or too large images. Maximum 5 photos, 8 MB each." },
      { status: 400 }
    );
  }

  try {
    const result = await recogniseIngredients({
      images: images.map((base64) => ({
        mimeType: "image/jpeg", // camera photos; client converts when needed
        base64,
      })),
    });

    return NextResponse.json({
      ...result,
      storage_location,
    });
  } catch (err) {
    if (err instanceof GeminiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Unexpected scan error:", err);
    return NextResponse.json(
      { error: "Something went wrong while scanning. Please try again." },
      { status: 500 }
    );
  }
}
