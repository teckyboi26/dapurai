/**
 * Food photography for cuisine cards and recipe imagery.
 * Served from Unsplash's CDN (stable, hotlinkable photo IDs) — no API
 * key required. Consistent aspect ratios and crops via query params.
 */

// Curated, warm, appetising food photographs per cuisine.
const CUISINE_PHOTO_IDS: Record<string, string> = {
  chinese: "photo-1585032226651-759b368d7246", // wok noodles
  malay: "photo-1555949258-eb67b1ef0ceb", // nasi goreng style plate
  indian: "photo-1585937421612-70a008356fbe", // curry spread
  iban: "photo-1504674900247-0877df9cc836", // rustic bamboo-leaf meal
  western: "photo-1490645935967-10de6ba17061", // fresh western table
  italian: "photo-1621996346565-e3dbc646d9a9", // pasta
  random: "photo-1546069901-ba9599a7e63c", // mixed colourful bowl
  surprise: "photo-1512621776951-a57141f2eefd", // vibrant salad bowl
  all: "photo-1504674900247-0877df9cc836", // abundant table
};

const RECIPE_PHOTO_POOL = [
  "photo-1546069901-ba9599a7e63c",
  "photo-1567620905732-2d1ec7ab7445",
  "photo-1540189549336-e6e99c3679fe",
  "photo-1565299624946-b28f40a0ae38",
  "photo-1565958011703-44f9829ba187",
  "photo-1482049016688-2d3e1b311543",
  "photo-1476224203421-9ac39bcb3327",
  "photo-1455619452474-d2be8b1e70cd",
  "photo-1432139555190-5850dae6af22",
  "photo-1473093295043-cdd812d0e601",
];

const UNSPLASH_BASE = "https://images.unsplash.com";

function buildUrl(photoId: string, w: number, h: number): string {
  return `${UNSPLASH_BASE}/${photoId}?auto=format&fit=crop&w=${w}&h=${h}&q=70`;
}

/** Photo URL for a cuisine selector card (wide, landscape crop). */
export function cuisineImage(cuisineId: string, w = 480, h = 320): string {
  const id = CUISINE_PHOTO_IDS[cuisineId] ?? CUISINE_PHOTO_IDS.all;
  return buildUrl(id, w, h);
}

/**
 * Deterministic photo for a recipe card — hashed from the recipe name so
 * the same dish always shows the same photograph (stable across
 * re-renders and sessions), with variety across dishes.
 */
export function recipeImage(recipeName: string, w = 640, h = 480): string {
  let hash = 0;
  for (let i = 0; i < recipeName.length; i++) {
    hash = (hash * 31 + recipeName.charCodeAt(i)) >>> 0;
  }
  const photoId = RECIPE_PHOTO_POOL[hash % RECIPE_PHOTO_POOL.length];
  return buildUrl(photoId, w, h);
}

/** Hero photograph for the homepage. */
export function heroImage(w = 960, h = 1080): string {
  return buildUrl("photo-1556910103-1c02745aae4d", w, h); // kitchen cooking scene
}

/** Generic ingredient/food texture for inventory headers. */
export function foodTextureImage(w = 480, h = 320): string {
  return buildUrl("photo-1498837167922-ddd27525d352", w, h);
}
