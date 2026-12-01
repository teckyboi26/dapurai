"use client";

/**
 * Client-side session + usage-event tracking helpers.
 * One shared implementation — previously duplicated in four pages.
 */

const SESSION_KEY = "dapurai:session-id";

export function getSessionId(): string {
  try {
    let id = sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    // Storage unavailable (private mode etc.) — ephemeral id.
    return crypto.randomUUID();
  }
}

/**
 * Fire-and-forget usage beacon; failures never block the UI.
 */
export async function track(
  eventType: string,
  data: Record<string, unknown>
): Promise<void> {
  try {
    await fetch("/api/usage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_type: eventType,
        session_id: getSessionId(),
        event_data: data,
      }),
    });
  } catch {
    // deliberately ignored — analytics must never break the app
  }
}
