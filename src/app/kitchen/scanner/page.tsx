"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Camera,
  Check,
  Eye,
  Loader2,
  RefreshCw,
  ScanLine,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { IMAGE_CONSTRAINTS } from "@/constants";
import { getSessionId, track } from "@/lib/client/session";
import {
  createPhoto,
  disposePhoto,
  FAILURE_REASONS,
  type KitchenPhoto,
  type ImageScanErrorCode,
} from "@/lib/client/images";
import type { DetectedIngredient, ImageScanResult } from "@/validations/ingredient";

const PENDING_KEY = "dapurai:pending-photos";

type ScanState =
  | { phase: "idle" }
  | { phase: "scanning" }
  | {
      phase: "results";
      ingredients: DetectedIngredient[];
      imageNotes: string;
      partialFailures: number;
    }
  | { phase: "error"; message: string };

export default function ScannerPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const replacingRef = useRef<string | null>(null);
  const [state, setState] = useState<ScanState>({ phase: "idle" });
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // ------------------------------------------------ add / remove / replace
  const addFiles = async (files: FileList | File[]) => {
    const slots = IMAGE_CONSTRAINTS.maxFiles - photos.length;
    if (slots <= 0) {
      setToast(`Maximum ${IMAGE_CONSTRAINTS.maxFiles} photos.`);
      return;
    }
    const candidates = Array.from(files).slice(0, slots);
    for (const file of candidates) {
      const photo = await createPhoto(file);
      if (photo) {
        // Functional update — no stale closure, order = upload order.
        setPhotos((prev) =>
          prev.length >= IMAGE_CONSTRAINTS.maxFiles ? prev : [...prev, photo]
        );
        void track("image_uploaded", { name: file.name, size: file.size });
      } else {
        setToast(
          `Couldn't add ${file.name || "that file"} — unsupported format or too large.`
        );
      }
    }
    setState((s) => (s.phase === "error" ? { phase: "idle" } : s));
  };

  const removePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) disposePhoto(target); // only now is the URL unused
      return prev.filter((p) => p.id !== id);
    });
    setState((s) => (s.phase === "error" ? { phase: "idle" } : s));
  };

  const beginReplace = (id: string) => {
    replacingRef.current = id;
    replaceInputRef.current?.click();
  };

  const completeReplace = async (files: FileList | null) => {
    const id = replacingRef.current;
    replacingRef.current = null;
    if (!id || !files || files.length === 0) return;
    const prepared = await createPhoto(files[0]);
    if (!prepared) {
      setToast("Couldn't use that file — unsupported or too large.");
      return;
    }
    // A replace is a new file → new stable id; the old photo's URL is
    // revoked only once, inside the functional update.
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) disposePhoto(target);
      return prev.map((p) => (p.id === id ? prepared : p));
    });
    setState((s) => (s.phase === "error" ? { phase: "idle" } : s));
  };

  // ------------------------------------------------ persistence
  // Photos survive accidental navigation (sessionStorage). Object URLs
  // can't survive a reload, so previews are rebuilt from payloads.
  // Lazy initialiser: read-once on first client render — no effect, no
  // cascading render, and it re-hydrates photos before paint.
  const [photos, setPhotos] = useState<KitchenPhoto[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = sessionStorage.getItem(PENDING_KEY);
      if (!raw) return [];
      sessionStorage.removeItem(PENDING_KEY);
      const restored = JSON.parse(raw) as {
        id: string;
        base64: string;
        mimeType: string;
        status: KitchenPhoto["status"];
        error_code: string | null;
        error_message: string | null;
      }[];
      return restored.map((r) => ({
        id: r.id,
        objectUrl: `data:${r.mimeType};base64,${r.base64}`,
        file: new File([], "photo", { type: r.mimeType }),
        base64: r.base64,
        mimeType: r.mimeType,
        status: r.status,
        error_code: (r.error_code as ImageScanErrorCode | null) ?? null,
        error_message: r.error_message ?? null,
      }));
    } catch {
      return [];
    }
  });

  // Persist the serialisable form whenever photos change.
  useEffect(() => {
    if (photos.length === 0) {
      sessionStorage.removeItem(PENDING_KEY);
      return;
    }
    const serialisable = photos.map((p) => ({
      id: p.id,
      base64: p.base64,
      mimeType: p.mimeType,
      status: p.status,
      error_code: p.error_code,
      error_message: p.error_message,
    }));
    try {
      sessionStorage.setItem(PENDING_KEY, JSON.stringify(serialisable));
    } catch {
      // Quota exceeded — degrade silently; photos still live in memory.
    }
  }, [photos]);

  // ------------------------------------------------ scanning
  const scan = async () => {
    // Add-More-Photos: analyse ONLY photos that haven't completed yet.
    // Previously-confirmed photos are never re-analysed — their
    // ingredients are already merged into the results state.
    const toScan = photos.filter((p) => p.status !== "completed");
    if (toScan.length === 0) return;
    const sessionId = getSessionId();
    setState({ phase: "scanning" });
    setPhotos((prev) =>
      prev.map((p) =>
        p.status === "completed"
          ? p
          : { ...p, status: "analysing" as const, error_code: null, error_message: null }
      )
    );

    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          images: toScan.map((p) => ({
            id: p.id,
            base64: p.base64,
            mime_type: p.mimeType,
          })),
          session_id: sessionId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Scan failed. Please try again.");
      }

      const perImage = (data.results ?? []) as ImageScanResult[];
      const okCount = perImage.filter((r) => r.ok).length;
      const newIngredients = (data.ingredients ?? []) as DetectedIngredient[];
      setState((s) => ({
        phase: "results",
        // Merge: keep previously detected ingredients (already confirmed
        // by earlier scans) and add the new batch, deduped by name.
        ingredients:
          s.phase === "results"
            ? mergeIngredients(s.ingredients, newIngredients)
            : newIngredients,
        imageNotes: data.image_notes ?? (s.phase === "results" ? s.imageNotes : ""),
        // Total failures = failures from THIS batch + any still-failed
        // photos from before.
        partialFailures:
          (s.phase === "results" ? s.partialFailures : 0) + (perImage.length - okCount),
      }));
      setPhotos((prev) =>
        prev.map((p) => {
          const r = perImage.find((x) => x.image_id === p.id);
          if (!r) {
            return {
              ...p,
              status: "failed" as const,
              error_code: "api_error",
              error_message: "No result returned for this photo.",
            };
          }
          return {
            ...p,
            status: r.ok ? ("completed" as const) : ("failed" as const),
            error_code: (r.error_code as ImageScanErrorCode | null) ?? null,
            error_message: r.error_message ?? null,
          };
        })
      );
    } catch (err) {
      setPhotos((prev) =>
        prev.map((p) =>
          p.status === "analysing"
            ? { ...p, status: "failed" as const, error_code: "api_error", error_message: null }
            : p
        )
      );
      setState({
        phase: "error",
        message: err instanceof Error ? err.message : "Scan failed. Please try again.",
      });
    }
  };

  const retryPhoto = async (id: string) => {
    const photo = photos.find((p) => p.id === id);
    if (!photo) return;
    const sessionId = getSessionId();
    setPhotos((prev) =>
      prev.map((p) =>
        p.id === id
          ? { ...p, status: "analysing" as const, error_code: null, error_message: null }
          : p
      )
    );
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          images: [{ id: photo.id, base64: photo.base64, mime_type: photo.mimeType }],
          session_id: sessionId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Scan failed.");
      const r = (data.results?.[0] ?? null) as ImageScanResult | null;
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === id
            ? {
                ...p,
                status: r?.ok ? ("completed" as const) : ("failed" as const),
                error_code: (r?.error_code as ImageScanErrorCode | null) ?? null,
                error_message: r?.error_message ?? "This photo could not be analysed.",
              }
            : p
        )
      );
      if (r?.ok) {
        setState((s) =>
          s.phase === "results"
            ? {
                ...s,
                ingredients: mergeIngredients(s.ingredients, r.ingredients),
                partialFailures: Math.max(0, s.partialFailures - 1),
              }
            : {
                phase: "results",
                ingredients: r.ingredients,
                imageNotes: r.image_notes ?? "",
                partialFailures: 0,
              }
        );
      } else if (r && !r.ok) {
        setState((s) =>
          s.phase === "results" ? { ...s, partialFailures: s.partialFailures + 1 } : s
        );
      }
    } catch {
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === id
            ? {
                ...p,
                status: "failed" as const,
                error_code: "api_error",
                error_message: "Retry failed. The AI service may be busy.",
              }
            : p
        )
      );
    }
  };

  const anyScanning = photos.some((p) => p.status === "analysing");
  const allCompleted = photos.length > 0 && photos.every((p) => p.status === "completed");
  const canScan =
    photos.length > 0 &&
    !anyScanning &&
    (state.phase === "idle" || state.phase === "error" || state.phase === "results");
  const scanLabel = () => {
    if (anyScanning) return "Analysing…";
    const unscanned = photos.filter((p) => p.status !== "completed").length;
    if (unscanned === 0) return "All photos analysed";
    return `Analyse ${unscanned} photo${unscanned > 1 ? "s" : ""}`;
  };

  const proceed = () => {
    if (state.phase !== "results" || state.ingredients.length === 0) return;
    sessionStorage.setItem(
      "dapurai:scan-results",
      JSON.stringify({ ingredients: state.ingredients })
    );
    void track("ingredients_confirmed", { count: state.ingredients.length });
    router.push("/kitchen/ingredients");
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Scan My Kitchen</h1>
        <p className="mt-1 max-w-lg text-sm leading-relaxed text-muted-foreground">
          Photograph your fridge, cabinet, shelf, counter or grocery bag — fresh
          food, packaged food and labelled products all count.
        </p>
      </div>

      {/* Upload area — always available for adding more photos */}
      <div
        className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-border bg-muted/40 p-5 text-center transition-colors hover:border-primary/50 hover:bg-muted/60"
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void addFiles(e.dataTransfer.files);
        }}
      >
        <Camera className="size-6 text-muted-foreground" />
        <p className="text-sm font-medium">
          {photos.length === 0 ? "Take a photo or upload" : "Add more photos"}
        </p>
        <p className="text-xs text-muted-foreground">
          Drag &amp; drop, or tap to open camera · up to {IMAGE_CONSTRAINTS.maxFiles} photos
        </p>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        capture="environment"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void addFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void completeReplace(e.target.files);
          e.target.value = "";
        }}
      />

      {/* Photo grid — per-image cards */}
      {photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {photos.map((photo) => (
            <PhotoCard
              key={photo.id}
              photo={photo}
              onRemove={() => removePhoto(photo.id)}
              onReplace={() => beginReplace(photo.id)}
              onRetry={() => void retryPhoto(photo.id)}
              onPreview={() => setLightbox(photo.objectUrl)}
              disabled={anyScanning}
            />
          ))}
        </ul>
      )}

      {/* Scan error banner */}
      {state.phase === "error" && (
        <div
          className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
          role="alert"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <div>
            <p>{state.message}</p>
            <button
              type="button"
              className="mt-1 underline underline-offset-2"
              onClick={() => setState({ phase: "idle" })}
            >
              Try again
            </button>
          </div>
        </div>
      )}

      {/* Primary action — never a dead disabled button: when everything
          is analysed it becomes a secondary "add more" affordance, and
          the CTA shifts to confirming ingredients (shown in results). */}
      {allCompleted && state.phase === "results" ? (
        <Button
          size="lg"
          variant="outline"
          className="h-12 text-base"
          onClick={() => fileInputRef.current?.click()}
        >
          <Camera className="size-5" data-icon="inline-start" />
          Add more photos
        </Button>
      ) : (
        <Button
          size="lg"
          className="h-12 text-base"
          disabled={!canScan}
          onClick={scan}
        >
          {anyScanning ? (
            <>
              <Loader2 className="size-5 animate-spin" data-icon="inline-start" />
              {scanLabel()}
            </>
          ) : (
            <>
              <ScanLine className="size-5" data-icon="inline-start" />
              {scanLabel()}
            </>
          )}
        </Button>
      )}

      {/* Results */}
      {state.phase === "results" && (
        <Card>
          <CardHeader>
            <CardTitle>
              {state.ingredients.length > 0
                ? `Detected ${state.ingredients.length} ingredient${state.ingredients.length === 1 ? "" : "s"}`
                : "No ingredients recognised"}
              {state.partialFailures > 0 && (
                <Badge variant="outline" className="ml-2">
                  {state.partialFailures} photo{state.partialFailures > 1 ? "s" : ""} failed
                </Badge>
              )}
            </CardTitle>
            {state.imageNotes && <CardDescription>{state.imageNotes}</CardDescription>}
            {state.partialFailures > 0 && (
              <CardDescription className="text-destructive">
                Failed photos keep their error report on their card — remove them or
                retry individually. Successful photos are unaffected.
              </CardDescription>
            )}
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <ul className="flex flex-col gap-2">
              {state.ingredients.map((ing, i) => (
                <li
                  key={`${ing.name}-${i}`}
                  className="flex items-center justify-between gap-3 rounded-lg border p-3"
                >
                  <div className="flex items-center gap-3">
                    <Check className="size-4 text-primary" />
                    <div>
                      <p className="font-medium capitalize">{ing.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {ing.category} · {ing.quantity_estimate}
                        {ing.brand ? ` · ${ing.brand}` : ""}
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant={
                      ing.identification_status === "identified"
                        ? "secondary"
                        : "outline"
                    }
                  >
                    {ing.identification_status === "identified"
                      ? "identified"
                      : ing.identification_status === "possible"
                        ? "possible"
                        : "uncertain"}
                  </Badge>
                </li>
              ))}
              {state.ingredients.length === 0 && (
                <li className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
                  No ingredients were recognised. Try a closer, brighter photo,
                  or add ingredients manually.
                </li>
              )}
            </ul>

            <Button
              size="lg"
              className="h-12 text-base"
              disabled={state.ingredients.length === 0}
              onClick={proceed}
            >
              Review &amp; confirm ingredients
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Preview lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Photo preview"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightbox}
            alt="Kitchen photo preview"
            className="max-h-[80vh] max-w-full rounded-xl object-contain"
          />
          <button
            type="button"
            className="absolute right-4 top-4 flex size-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            onClick={() => setLightbox(null)}
            aria-label="Close preview"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-foreground px-4 py-2 text-sm text-background shadow-lg md:bottom-8">
          {toast}
          <button
            type="button"
            className="ml-3 text-background/70"
            onClick={() => setToast(null)}
            aria-label="Dismiss"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Photo card: thumbnail, visible remove, replace, preview, status.  */
/* ------------------------------------------------------------------ */

/** Merge two ingredient lists by name, keeping higher confidence. */
function mergeIngredients(
  existing: DetectedIngredient[],
  incoming: DetectedIngredient[]
): DetectedIngredient[] {
  const byName = new Map(existing.map((i) => [i.name.trim().toLowerCase(), i]));
  for (const ing of incoming) {
    const key = ing.name.trim().toLowerCase();
    const prev = byName.get(key);
    if (!prev || ing.confidence > prev.confidence) byName.set(key, ing);
  }
  return Array.from(byName.values());
}

function PhotoCard({
  photo,
  onRemove,
  onReplace,
  onRetry,
  onPreview,
  disabled,
}: {
  photo: KitchenPhoto;
  onRemove: () => void;
  onReplace: () => void;
  onRetry: () => void;
  onPreview: () => void;
  disabled: boolean;
}) {
  return (
    <li className="group relative overflow-hidden rounded-xl border bg-card">
      <div className="relative aspect-square">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photo.objectUrl}
          alt="Kitchen photo"
          className="h-full w-full object-cover"
        />

        {/* Always-visible remove (touch friendly) — top-right */}
        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          className="absolute right-1.5 top-1.5 flex size-7 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition-colors hover:bg-destructive disabled:opacity-40"
          aria-label="Remove photo"
        >
          <Trash2 className="size-3.5" />
        </button>

        {/* Preview action — bottom-left, visible on hover/touch */}
        <div className="absolute bottom-1.5 left-1.5 flex gap-1.5">
          <button
            type="button"
            onClick={onPreview}
            className="flex size-7 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition-colors hover:bg-black/80"
            aria-label="Preview photo"
          >
            <Eye className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={onReplace}
            disabled={disabled}
            className="flex size-7 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition-colors hover:bg-black/80 disabled:opacity-40"
            aria-label="Replace photo"
          >
            <RefreshCw className="size-3.5" />
          </button>
        </div>

        {/* Status overlay */}
        {photo.status === "analysing" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-primary/60 backdrop-blur-[2px]">
            <Loader2 className="size-6 animate-spin text-white" />
            <span className="text-xs font-medium text-white">Analysing…</span>
          </div>
        )}
        {photo.status === "completed" && (
          <div className="absolute left-1.5 top-1.5 flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Check className="size-4" />
          </div>
        )}
        {photo.status === "failed" && (
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1.5 bg-destructive/90 p-2 text-white">
            <div className="flex items-center gap-1.5">
              <AlertCircle className="size-3.5 shrink-0" />
              <span className="text-xs font-semibold">Couldn&apos;t analyse</span>
            </div>
            <ul className="text-[0.65rem] leading-tight opacity-90">
              {(FAILURE_REASONS[photo.error_code ?? "api_error"] ?? FAILURE_REASONS.api_error)
                .slice(0, 2)
                .map((reason) => (
                  <li key={reason}>· {reason}</li>
                ))}
            </ul>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={onRetry}
                className="rounded-md bg-white/20 px-2 py-1 text-[0.65rem] font-medium hover:bg-white/30"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={onRemove}
                className="rounded-md bg-white/20 px-2 py-1 text-[0.65rem] font-medium hover:bg-white/30"
              >
                Remove
              </button>
            </div>
            {photo.error_message && (
              <p className="text-[0.6rem] leading-tight opacity-80">{photo.error_message}</p>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
