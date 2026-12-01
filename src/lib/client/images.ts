"use client";

import { IMAGE_CONSTRAINTS } from "@/constants";

/**
 * Image pipeline state and helpers — client-side.
 *
 * Every photo gets a stable, unique id at creation. Ids are never
 * derived from array position, so adding/removing/replacing images
 * can never re-bind a preview to the wrong file.
 */

export type ImageStatus =
  | "waiting"      // uploaded, not yet scanned
  | "analysing"    // scan in flight for this image
  | "completed"    // scan succeeded
  | "failed";      // scan failed (see error_code)

export interface KitchenPhoto {
  /** Stable unique id — the ONLY identity for this photo. */
  id: string;
  /** Object URL for preview. Revoked only when the photo is removed. */
  objectUrl: string;
  /** Original File reference, kept for re-scan/replace. */
  file: File;
  /** Base64 payload (no data: prefix) produced during preparation. */
  base64: string;
  /** Actual MIME type of the prepared payload. */
  mimeType: string;
  status: ImageStatus;
  /** Per-image failure reason; null unless status is "failed". */
  error_code: ImageScanErrorCode | null;
  error_message: string | null;
}

export type ImageScanErrorCode =
  | "unanalysable"
  | "unsupported_format"
  | "too_large"
  | "too_dark"
  | "api_capacity"
  | "api_error";

/**
 * Compress a File to a JPEG (quality 0.82, max edge 1600px).
 * Returns a data URL; images smaller than the cap pass through
 * unchanged apart from re-encoding consistency.
 *
 * Why: phone photos are 3–8 MB and 4000px+. Downsizing to 1600px
 * keeps recognition quality (labels stay readable) while making
 * uploads ~10x faster and the payload a known-good JPEG.
 */
export async function prepareImage(
  file: File
): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const scale = Math.min(
      1,
      IMAGE_CONSTRAINTS.maxEdgePx / Math.max(img.width, img.height)
    );
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.drawImage(img, 0, 0, targetW, targetH);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
    return {
      dataUrl,
      base64: dataUrl.split(",")[1] ?? "",
      mimeType: "image/jpeg",
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read this image."));
    img.src = src;
  });
}

/**
 * Create a KitchenPhoto from a raw File — the single entry point
 * that guarantees id/preview/payload all belong to the same file.
 */
export async function createPhoto(file: File): Promise<KitchenPhoto | null> {
  // Type gate: keep camera formats, convert exotic types via re-encode.
  const accepted = IMAGE_CONSTRAINTS.acceptedMimeTypes;
  if (!accepted.includes(file.type as never)) {
    return null; // unsupported format
  }
  if (file.size > IMAGE_CONSTRAINTS.maxSizeBytes) {
    return null; // too large even before compression
  }
  try {
    const prepared = await prepareImage(file);
    if (!prepared.base64) return null;
    return {
      id: crypto.randomUUID(),
      objectUrl: URL.createObjectURL(file),
      file,
      base64: prepared.base64,
      mimeType: prepared.mimeType,
      status: "waiting",
      error_code: null,
      error_message: null,
    };
  } catch {
    return null;
  }
}

/**
 * Release a photo's object URL. Call ONLY when the photo is removed
 * (or replaced) — never while it is still displayed.
 */
export function disposePhoto(photo: KitchenPhoto): void {
  URL.revokeObjectURL(photo.objectUrl);
}

export const FAILURE_REASONS: Record<string, string[]> = {
  unanalysable: [
    "The photo may be too blurry",
    "The food may be obstructed",
    "The AI could not find identifiable food in it",
  ],
  too_dark: [
    "The photo is too dark",
    "Try brighter, more even lighting",
  ],
  unsupported_format: [
    "This image format is not supported",
    "Re-save it as JPEG or PNG and try again",
  ],
  too_large: [
    "This image is too large",
    "Try a smaller or compressed version",
  ],
  api_capacity: [
    "The AI service was busy at that moment",
    "Usually recovers within a minute",
  ],
  api_error: [
    "Image processing failed",
    "Retrying often works",
  ],
};
