"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Camera, Check, Loader2, ScanLine, Trash2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { IMAGE_CONSTRAINTS } from "@/constants";
import type { DetectedIngredient } from "@/validations/ingredient";

interface Photo {
  id: string;
  dataUrl: string; // preview only
  base64: string; // sent to API
}

type ScanState =
  | { phase: "idle" }
  | { phase: "scanning"; progress: number }
  | { phase: "results"; ingredients: DetectedIngredient[]; imageNotes: string }
  | { phase: "error"; message: string };

const CONVERSION_TOLERANCE = 0.9;

export default function ScannerPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [state, setState] = useState<ScanState>({ phase: "idle" });

  const addPhotos = useCallback(
    (files: FileList | File[]) => {
      const accepted: Photo[] = [];
      for (const file of Array.from(files)) {
        if (!IMAGE_CONSTRAINTS.acceptedMimeTypes.includes(file.type as never)) continue;
        if (file.size > IMAGE_CONSTRAINTS.maxSizeBytes) continue;
        const reader = new FileReader();
        const readPromise = new Promise<Photo | null>((resolve) => {
          reader.onload = () => {
            const dataUrl = String(reader.result ?? "");
            const base64 = dataUrl.split(",")[1] ?? "";
            resolve({ id: crypto.randomUUID(), dataUrl, base64 });
          };
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(file);
        });
        const photo = readPromise;
        // We collect synchronously and resolve state below.
        void photo.then((p) => {
          if (p) {
            setPhotos((prev) =>
              prev.length >= IMAGE_CONSTRAINTS.maxFiles
                ? prev
                : [...prev, p]
            );
          }
        });
        void accepted;
      }
    },
    []
  );

  const removePhoto = (id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  const scan = async () => {
    if (photos.length === 0) return;
    setState({ phase: "scanning", progress: 15 });

    const sessionId = getSessionId();

    // Progress theatre is honest: it reflects upload + AI wait steps.
    const timer = setInterval(() => {
      setState((s) =>
        s.phase === "scanning"
          ? { phase: "scanning", progress: Math.min(s.progress + 7, 90) }
          : s
      );
    }, 900);

    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          images: photos.map((p) => p.base64),
          session_id: sessionId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Scan failed. Please try again.");
      }
      setState({
        phase: "results",
        ingredients: data.ingredients ?? [],
        imageNotes: data.image_notes ?? "",
      });
      void track("ingredient_detection_completed", sessionId, {
        detected: data.ingredients?.length ?? 0,
      });
    } catch (err) {
      setState({
        phase: "error",
        message: err instanceof Error ? err.message : "Scan failed. Please try again.",
      });
    } finally {
      clearInterval(timer);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Scan My Kitchen</h1>
        <p className="text-sm text-muted-foreground">
          Photograph your fridge, pantry or counter — AI lists what it spots.
        </p>
      </div>

      {/* Upload area */}
      <Card>
        <CardHeader>
          <CardTitle>Photos</CardTitle>
          <CardDescription>
            Up to {IMAGE_CONSTRAINTS.maxFiles} photos, {IMAGE_CONSTRAINTS.maxSizeBytes / (1024 * 1024)} MB each.
            Works with your phone camera.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div
            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/40 p-8 text-center transition-colors hover:border-primary/50 hover:bg-muted/60"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              addPhotos(e.dataTransfer.files);
            }}
          >
            <Camera className="size-8 text-muted-foreground" />
            <p className="text-sm font-medium">Take a photo or upload</p>
            <p className="text-xs text-muted-foreground">
              Drag &amp; drop, or tap to open camera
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
              if (e.target.files) addPhotos(e.target.files);
              e.target.value = ""; // allow re-selecting the same file
            }}
          />

          {photos.length > 0 && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {photos.map((photo) => (
                <div key={photo.id} className="group relative aspect-square">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.dataUrl}
                    alt="Kitchen photo"
                    className="h-full w-full rounded-lg object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removePhoto(photo.id)}
                    className="absolute -right-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full bg-destructive text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                    aria-label="Remove photo"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {state.phase === "scanning" && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                AI is looking at your kitchen…
              </div>
              <Progress value={state.progress} />
            </div>
          )}

          {state.phase === "error" && (
            <div className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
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

          <Button
            size="lg"
            className="h-12 text-base"
            disabled={photos.length === 0 || state.phase === "scanning"}
            onClick={scan}
          >
            {state.phase === "scanning" ? (
              <>
                <Loader2 className="size-5 animate-spin" data-icon="inline-start" />
                Scanning…
              </>
            ) : (
              <>
                <ScanLine className="size-5" data-icon="inline-start" />
                Scan {photos.length > 0 ? `${photos.length} photo${photos.length > 1 ? "s" : ""}` : ""}
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Results */}
      {state.phase === "results" && (
        <Card>
          <CardHeader>
            <CardTitle>
              Detected {state.ingredients.length} ingredient
              {state.ingredients.length === 1 ? "" : "s"}
            </CardTitle>
            {state.imageNotes && (
              <CardDescription>{state.imageNotes}</CardDescription>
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
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant={ing.confidence >= 0.7 ? "secondary" : "outline"}
                  >
                    {ing.confidence >= 0.7
                      ? "confident"
                      : ing.confidence >= 0.4
                        ? "uncertain"
                        : "low"}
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
              onClick={() => {
                // Pass results to the editable inventory step.
                sessionStorage.setItem(
                  "dapurai:scan-results",
                  JSON.stringify({ ingredients: state.ingredients })
                );
                void track("ingredients_confirmed", getSessionId(), {
                  count: state.ingredients.length,
                });
                router.push("/kitchen/ingredients");
              }}
            >
              Review &amp; confirm ingredients
              <Upload className="size-5" data-icon="inline-end" />
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ---- Session helpers -------------------------------------------------

function getSessionId(): string {
  const KEY = "dapurai:session-id";
  let id = sessionStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(KEY, id);
  }
  return id;
}

async function track(
  eventType: string,
  sessionId: string,
  data: Record<string, unknown>
) {
  // Fire-and-forget usage beacon; failures never block the UI.
  try {
    await fetch("/api/usage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_type: eventType,
        session_id: sessionId,
        event_data: data,
      }),
    });
  } catch {
    // deliberately ignored
  }
}
