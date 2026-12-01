// Find a working Gemini vision model for this API key.
import { readFileSync } from "node:fs";

const env = readFileSync(".env.local", "utf8");
const key = env.match(/^GEMINI_API_KEY=(.+)$/m)[1].trim();
const b64 = readFileSync("test-food.jpg").toString("base64");

const body = JSON.stringify({
  contents: [
    {
      role: "user",
      parts: [
        { inline_data: { mime_type: "image/jpeg", data: b64 } },
        { text: 'List the visible food ingredients as JSON {"ingredients":[{"name":""}]}' },
      ],
    },
  ],
  generationConfig: { responseMimeType: "application/json" },
});

const models = [
  "gemini-flash-latest",
  "gemini-3.5-flash",
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-2.5-flash",
];

for (const m of models) {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        signal: AbortSignal.timeout(45_000),
      }
    );
    const data = await res.json();
    if (res.ok) {
      const text =
        data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") ?? "";
      console.log(m, "→ OK:", text.substring(0, 250));
      break;
    } else {
      console.log(m, "→", res.status, (data.error?.message ?? "").substring(0, 100));
    }
  } catch (e) {
    console.log(m, "→ ERR", e.message.substring(0, 80));
  }
}
