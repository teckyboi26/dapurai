"use client";

/**
 * Kitchen preferences — client state + persistence.
 *
 * Local-first: equipment and time preference are kept in localStorage so
 * the UI works instantly and offline; whenever they change they are also
 * synced to the server (Supabase kitchen_preferences via /api/preferences)
 * keyed by a stable anonymous profile id.
 */

const PROFILE_KEY = "dapurai:profile-id";
const PREFS_KEY = "dapurai:kitchen-preferences";

export interface KitchenPrefs {
  appliances: string[];
  basic_equipment: string[];
  cooking_time_preference: string | null;
}

export const EMPTY_PREFS: KitchenPrefs = {
  appliances: [],
  basic_equipment: [],
  cooking_time_preference: null,
};

/** Stable anonymous profile id — survives sessions (localStorage). */
export function getProfileId(): string {
  try {
    let id = localStorage.getItem(PROFILE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(PROFILE_KEY, id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

export function loadPrefs(): KitchenPrefs {
  if (typeof window === "undefined") return EMPTY_PREFS;
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<KitchenPrefs>;
      return {
        appliances: Array.isArray(parsed.appliances) ? parsed.appliances : [],
        basic_equipment: Array.isArray(parsed.basic_equipment)
          ? parsed.basic_equipment
          : [],
        cooking_time_preference: parsed.cooking_time_preference ?? null,
      };
    }
  } catch {
    // corrupt storage
  }
  return EMPTY_PREFS;
}

export function savePrefs(prefs: KitchenPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // storage full — server sync still attempted
  }
  // Fire-and-forget server sync; failures never block the UI.
  void fetch("/api/preferences", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ profile_id: getProfileId(), ...prefs }),
  }).catch(() => undefined);
}
