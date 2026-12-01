/**
 * Gemini API client — server-side only.
 * The API key is read from the environment and never sent to the browser.
 */
const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";

const VISION_MODEL = process.env.GEMINI_VISION_MODEL ?? "gemini-2.5-flash";
const TEXT_MODEL = process.env.GEMINI_TEXT_MODEL ?? "gemini-2.5-flash";

// Fallback chain: if a model is overloaded/unavailable, try the next.
const FALLBACK_MODELS = [
  "gemini-3.5-flash",
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-flash-latest",
  "gemini-3.8-flash",
  "gemini-3.1-flash-lite",
];

export class GeminiError extends Error {
  constructor(
    message: string,
    public readonly status: number = 500
  ) {
    super(message);
    this.name = "GeminiError";
  }
}

export function getApiKey(): string {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new GeminiError(
      "AI service is not configured (missing GEMINI_API_KEY). Ask the owner to set it up.",
      503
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

async function callGemini(
  model: string,
  body: GeminiRequestBody
): Promise<string> {
  const models = [model, ...FALLBACK_MODELS.filter((m) => m !== model)];
  let lastError: GeminiError | null = null;

  for (const candidateModel of models) {
    try {
      return await callGeminiOnce(candidateModel, body);
    } catch (err) {
      if (err instanceof GeminiError && isTransient(err)) {
        lastError = err;
        continue; // try next fallback model
      }
      throw err; // non-transient errors are surfaced immediately
    }
  }
  throw (
    lastError ??
    new GeminiError("The AI service is unavailable. Please try again.", 503)
  );
}

function isTransient(err: GeminiError): boolean {
  // 429/503 = rate limit or overload; 502/504 = gateway/timeout. Also treat
  // "no longer available" model errors as transient so we fall through.
  return (
    err.status === 429 ||
    err.status === 503 ||
    err.status === 502 ||
    err.status === 504 ||
    /no longer available/i.test(err.message)
  );
}

async function callGeminiOnce(
  model: string,
  body: GeminiRequestBody
): Promise<string> {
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
      throw new GeminiError("The AI service took too long to respond. Please try again.", 504);
    }
    throw new GeminiError("Could not reach the AI service. Please try again.", 502);
  }

  const data = (await response.json().catch(() => null)) as GeminiResponseBody | null;

  if (!response.ok) {
    const message = data?.error?.message ?? `AI service error (HTTP ${response.status})`;
    if (response.status === 429) {
      throw new GeminiError("The AI service is busy right now (rate limit). Please wait a moment and try again.", 429);
    }
    throw new GeminiError(`${message}`, response.status);
  }

  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? "")
    .join("");
  if (!text) {
    throw new GeminiError("The AI returned an empty response. Please try again.", 502);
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
  });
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
  });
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
