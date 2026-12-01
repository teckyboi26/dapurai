/**
 * Minimal in-memory rate limiter — adequate for a hackathon deployment.
 * Keyed by client identifier; resets after the window.
 */
const WINDOW_MS = 60_000;
const MAX_CALLS = 5;

const buckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  name: string,
  request: Request
): { ok: true } | { ok: false } {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    "local";

  const key = `${name}:${ip}`;
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { ok: true };
  }

  if (bucket.count >= MAX_CALLS) {
    return { ok: false };
  }

  bucket.count += 1;
  return { ok: true };
}
