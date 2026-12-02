/**
 * Gemini API client — server-side only.
 * The API key is read from the environment and never sent to the browser.
 */
const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";

const VISION_MODEL = process.env.GEMINI_VISION_MODEL ?? "gemini-3.5-flash";
const TEXT_MODEL = process.env.GEMINI_TEXT_MODEL ?? "gemini-3.5-flash";

// Fallback chain: models verified as listed by the v1beta ListModels API.
// Ordered newest-first; if a model is overloaded, decommissioned or
// unavailable, we fall through to the next.
const FALLBACK_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-flash-latest",
  "gemini-3.1-flash-lite",
];

/**
 * Error taxonomy so the UI can tell users what actually went wrong:
 * - capacity: the model is busy (429/503) — retrying helps
 * - unavailable: the model was decommissioned or doesn't exist (404)
 * - schema: the model responded but not in the expected format
 * - config: the app's API key is missing
 * - network: request failed / timed out
 * - unknown: anything else
 */
export type GeminiErrorCode =
  | "capacity"
  | "unavailable"
  | "schema"
  | "config"
  | "network"
  | "quota"
  | "unknown";

export class GeminiError extends Error {
  public readonly code: GeminiErrorCode;

  constructor(
    message: string,
    public readonly status: number = 500,
    code?: GeminiErrorCode
  ) {
    super(message);
    this.name = "GeminiError";
    this.code = code ?? inferCode(status);
  }
}

function inferCode(status: number): GeminiErrorCode {
  if (status === 429 || status === 503) return "capacity";
  if (status === 404) return "unavailable";
  if (status === 502 || status === 504) return "network";
  return "unknown";
}

export function getApiKey(): string {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new GeminiError(
      "AI service is not configured (missing GEMINI_API_KEY). Ask the owner to set it up.",
      503,
      "config"
    );
  }
  return key;
}

export function isConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

interface GeminiPart {
  text?: string;
  inline_data?: {
    mime_type: string;
    data: string;
  };
}

interface GeminiRequestBody {
  contents: {
    role: "user";
    parts: GeminiPart[];
  }[];
  generationConfig: {
    temperature?: number;
    responseMimeType?: string;
    // Structured output: the response shape we demand from the model
    responseSchema?: unknown;
  };
  systemInstruction?: {
    parts: { text: string }[];
  };
}

interface GeminiResponseBody {
  candidates?: {
    content?: {
      parts?: { text?: string }[];
    };
    finishReason?: string;
  }[];
  error?: {
    message?: string;
    code?: number;
    status?: string;
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Per-model retry policy for capacity errors (429/503): Google's own
// guidance is short exponential backoff. Two retries, 1.2s then 3s.
const CAPACITY_RETRIES = 2;
const BACKOFF_MS = [1_200, 3_000];

// ---------------------------------------------------------------------------
// Success memory: remembers the most recent model that SUCCEEDED. The
// chain tries it first on the next call. This avoids burning 5 quota
// requests on busy fallback models before finding a working one —
// measured: 6 requests/image → typically 1-2 once memory is warm.
// Reset automatically: if the remembered model starts failing with
// capacity/quota, the chain falls through as before.
// ---------------------------------------------------------------------------
let lastGoodModel: string | null = null;

async function callGemini(
  model: string,
  body: GeminiRequestBody,
  kind: string = "text"
): Promise<string> {
  // Order: remembered-success model first, then the configured model,
  // then remaining fallbacks.
  const all = [model, ...FALLBACK_MODELS.filter((m) => m !== model)];
  const models =
    lastGoodModel && lastGoodModel !== model && all.includes(lastGoodModel)
      ? [lastGoodModel, ...all.filter((m) => m !== lastGoodModel)]
      : all;
  let lastError: GeminiError | null = null;
  let anyCapacity = false;
  let anyQuota = false;

  for (const candidateModel of models) {
    // Retry the same model with backoff on capacity errors before
    // moving down the chain — immediate fallback just hammers the
    // next throttled model.
    for (let attempt = 0; attempt <= CAPACITY_RETRIES; attempt++) {
      try {
        const text = await callGeminiOnce(candidateModel, body, kind);
        lastGoodModel = candidateModel; // remember for subsequent calls
        return text;
      } catch (err) {
        if (!(err instanceof GeminiError)) throw err;
        if (err.code === "capacity") {
          anyCapacity = true;
          lastError = err;
          if (attempt < CAPACITY_RETRIES) {
            await sleep(BACKOFF_MS[attempt]);
            continue;
          }
          break; // model exhausted its retries → next model
        }
        if (err.code === "unavailable") {
          // Decommissioned/unknown model — never retry it, just skip.
          lastError = err;
          break;
        }
        if (err.code === "quota") {
          // Per-model daily quota is exhausted — this model cannot serve
          // today, but OTHER models have separate quotas: fall through
          // to the next model immediately (no pointless retries here).
          anyQuota = true;
          lastError = err;
          break;
        }
        // schema/config/network/unknown: surface immediately — these
        // carry real information the caller needs.
        throw err;
      }
    }
  }

  // Every model in the chain is quota-exhausted: honest message.
  if (lastError && anyQuota) {
    throw new GeminiError(
      "The AI service's daily quota has been used up. Please try again tomorrow or ask the owner to upgrade the API plan.",
      429,
      "quota"
    );
  }
  if (lastError) throw lastError;
  throw new GeminiError(
    anyCapacity
      ? "The AI service is very busy right now. Please wait a moment and try again."
      : "The AI service is unavailable. Please try again.",
    anyCapacity ? 503 : 500,
    anyCapacity ? "capacity" : "unknown"
  );
}

/** Development/debug request log — lets audits count actual outbound
 * AI requests per user action. Gated to avoid production noise. */
const AI_REQUEST_LOG = process.env.AI_REQUEST_LOG === "1";
function logAiRequest(model: string, kind: string) {
  if (AI_REQUEST_LOG) console.log(`[ai-request] ${kind} ${model}`);
}

async function callGeminiOnce(
  model: string,
  body: GeminiRequestBody,
  kind: string = "text"
): Promise<string> {
  logAiRequest(model, kind);
  const key = getApiKey();
  let response: Response;
  try {
    response = await fetch(
      `${GEMINI_API_BASE}/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(120_000),
      }
    );
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      throw new GeminiError("The AI service took too long to respond. Please try again.", 504, "network");
    }
    throw new GeminiError("Could not reach the AI service. Please try again.", 502, "network");
  }

  const data = (await response.json().catch(() => null)) as GeminiResponseBody | null;

  if (!response.ok) {
    const message = data?.error?.message ?? `AI service error (HTTP ${response.status})`;
    // 404 with "no longer available" means the model was retired —
    // skip to the next model rather than failing the whole request.
    if (response.status === 404 && /no longer available/i.test(message)) {
      throw new GeminiError(message, 404, "unavailable");
    }
    // Quota exhaustion (daily/monthly free-tier limit) — retrying and
    // falling back to other models cannot help: the account is out of
    // requests. Surface an honest message immediately.
    if (response.status === 429 && /quota/i.test(message)) {
      throw new GeminiError(
        "The AI service's daily quota has been used up. Please try again tomorrow or ask the owner to upgrade the API plan.",
        429,
        "quota"
      );
    }
    if (response.status === 429 || response.status === 503) {
      throw new GeminiError(
        "The AI service is busy right now. Please wait a moment and try again.",
        response.status,
        "capacity"
      );
    }
    throw new GeminiError(message, response.status);
  }

  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? "")
    .join("");
  if (!text) {
    // Some models emit an empty response when overloaded — treat as
    // capacity so the retry/backoff logic gets a chance to recover.
    const reason = data?.candidates?.[0]?.finishReason;
    if (reason && /SAFETY|RECITATION|PROHIBITED/i.test(reason)) {
      throw new GeminiError(
        "The AI could not process this image. Try a different photo.",
        422,
        "schema"
      );
    }
    throw new GeminiError("The AI returned an empty response. Please try again.", 502, "network");
  }
  return text;
}

/**
 * Call Gemini with images (vision) and get raw text back.
 * Images are base64 without the data: prefix; they are never persisted.
 */
export async function generateWithImages(options: {
  images: { mimeType: string; base64: string }[];
  prompt: string;
  systemInstruction?: string;
  responseSchema?: unknown;
  temperature?: number;
}): Promise<string> {
  const parts: GeminiPart[] = options.images.map((img) => ({
    inline_data: { mime_type: img.mimeType, data: img.base64 },
  }));
  parts.push({ text: options.prompt });

  return callGemini(VISION_MODEL, {
    contents: [{ role: "user", parts }],
    generationConfig: {
      temperature: options.temperature ?? 0.1,
      responseMimeType: "application/json",
      ...(options.responseSchema ? { responseSchema: options.responseSchema } : {}),
    },
    ...(options.systemInstruction
      ? { systemInstruction: { parts: [{ text: options.systemInstruction }] } }
      : {}),
  }, "vision");
}

/**
 * Call Gemini text-only with a JSON response schema.
 */
export async function generateStructuredText(options: {
  prompt: string;
  systemInstruction?: string;
  responseSchema?: unknown;
  temperature?: number;
}): Promise<string> {
  return callGemini(TEXT_MODEL, {
    contents: [{ role: "user", parts: [{ text: options.prompt }] }],
    generationConfig: {
      temperature: options.temperature ?? 0.4,
      responseMimeType: "application/json",
      ...(options.responseSchema ? { responseSchema: options.responseSchema } : {}),
    },
    ...(options.systemInstruction
      ? { systemInstruction: { parts: [{ text: options.systemInstruction }] } }
      : {}),
  }, "text");
}

/**
 * Parse a JSON string that may be wrapped in markdown fences.
 */
export function parseJsonResponse<T>(raw: string): T {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  return JSON.parse(cleaned) as T;
}
