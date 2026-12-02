// Shared application constants for DapurAI.

export const APP_NAME = "DapurAI";
export const APP_TAGLINE = "Don't buy more. Cook what's already there.";

export const STORAGE_LOCATIONS = [
  "refrigerator",
  "freezer",
  "pantry",
  "counter",
] as const;
export type StorageLocation = (typeof STORAGE_LOCATIONS)[number];

export const INGREDIENT_CATEGORIES = [
  "Protein",
  "Vegetable",
  "Fruit",
  "Carbohydrate",
  "Dairy",
  "Condiment & Sauce",
  "Spice & Herb",
  "Packaged Food",
  "Other",
] as const;
export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number];

export const DIFFICULTY_LEVELS = ["Beginner", "Easy", "Intermediate", "Advanced"] as const;
export type Difficulty = (typeof DIFFICULTY_LEVELS)[number];

// ---------------------------------------------------------------------------
// CUISINE SYSTEM — the single source of truth shared by frontend and backend.
// "random" mixes recipes across supported cuisines; "surprise" asks the AI to
// pick an interesting cuisine itself; "all" leaves cuisine unrestricted.
// ---------------------------------------------------------------------------
export const CUISINE_OPTIONS = [
  {
    id: "chinese",
    label: "Chinese",
    description: "Stir-fries, noodles, soups and traditional Chinese dishes.",
    promptHint: "Chinese — favour genuine regional dishes: char kway teow, Hokkien mee, claypot rice, congee, wonton soup, dumplings, mapo tofu, tomato-egg stir-fry, steamed fish, fried rice, braised dishes; Chinese-Malaysian home cooking counts",
    imageId: "chinese",
  },
  {
    id: "malay",
    label: "Malay",
    description: "Traditional Malay dishes, rice meals, sambal and local favourites.",
    promptHint: "Malay — favour genuine traditional dishes: nasi lemak, nasi kerabu, nasi dagang, nasi goreng kampung, rendang, asam pedas, ayam masak merah, sambal udang, laksa, lontong, gulai, ulam, masak lemak cili api",
    imageId: "malay",
  },
  {
    id: "indian",
    label: "Indian",
    description: "Indian curries, dhal, rice dishes, roti-based meals and vegetarian options.",
    promptHint: "Indian — favour genuine dishes: roti canai, dosa, idli, chapati, biryani, curries, tandoori, thosai, sambar, masala dosa, vegetable kurma, paneer dishes; Malaysian-Indian home cooking counts",
    imageId: "indian",
  },
  {
    id: "iban",
    label: "Iban",
    description: "Iban-inspired and Dayak cuisine, using regional ingredients and culturally appropriate recipes.",
    promptHint:
      "Iban/Dayak (Sarawak) — draw on documented traditions: manok pansoh, ikan pansoh, kasam-style preparations, tapioca-leaf dishes, bamboo-shoot dishes, local river fish, jungle vegetables (midin, pucuk ubi), umai where regionally appropriate. NEVER invent traditional dishes; clearly label modern Iban-inspired adaptations. Do not rename generic dishes as Iban food.",
    imageId: "iban",
  },
  {
    id: "western",
    label: "Western",
    description: "Pasta alternatives, sandwiches, roasts, soups, salads and other Western-style dishes.",
    promptHint: "Western — favour genuine dishes: roast chicken, pasta, sandwiches, burgers, salads, soups, stews, grilled dishes, casseroles, breakfast meals",
    imageId: "western",
  },
  {
    id: "italian",
    label: "Italian",
    description: "Pasta, risotto, pizza-inspired dishes and Italian cooking.",
    promptHint: "Italian — favour genuine dishes: aglio e olio, carbonara, lasagna, risotto, gnocchi, pesto pasta, margherita pizza, bruschetta, Italian soups and regional dishes",
    imageId: "italian",
  },
  {
    id: "random",
    label: "Random",
    description: "Explore a mixture of different cuisines.",
    promptHint: null, // handled specially: mix across cuisines
    imageId: "random",
  },
  {
    id: "surprise",
    label: "Surprise Me",
    description: "Let AI decide what you should cook.",
    promptHint: null, // handled specially: AI picks the cuisine
    imageId: "surprise",
  },
  {
    id: "all",
    label: "All Cuisines",
    description: "Discover recipes from every supported category.",
    promptHint: null, // no cuisine constraint
    imageId: "all",
  },
] as const;

export type CuisineOptionId = (typeof CUISINE_OPTIONS)[number]["id"];

export const CUISINE_IDS = CUISINE_OPTIONS.map((c) => c.id) as readonly CuisineOptionId[];

export function isCuisineId(value: string): value is CuisineOptionId {
  return (CUISINE_IDS as readonly string[]).includes(value);
}

export function cuisineOption(id: string): (typeof CUISINE_OPTIONS)[number] | undefined {
  return CUISINE_OPTIONS.find((c) => c.id === id);
}

// The structured enum sent to the AI / stored in the recipe schema. The AI
// returns a display cuisine string; the selector id drives generation.
export const AI_CUISINES = [
  "Chinese",
  "Malay",
  "Indian",
  "Iban",
  "Western",
  "Italian",
  "Malaysian",
  "Asian",
  "Fusion",
  "Other",
] as const;

// ---------------------------------------------------------------------------
// RECIPE FILTERS
// ---------------------------------------------------------------------------
export const TIME_OPTIONS = [10, 15, 30, 45, 60] as const; // minutes

export const BUDGET_OPTIONS = [5, 10, 15, 20] as const; // RM

// ---------------------------------------------------------------------------
// COOKING TIME PREFERENCES — banded duration options with AI-facing hints.
// Distinct from TIME_OPTIONS (recipe-generation caps): these are the
// user-preference bands shown in profile + discovery.
// ---------------------------------------------------------------------------
export const COOKING_TIME_PREFERENCES = [
  { id: "under-10", label: "Under 10 minutes", maxMinutes: 10 },
  { id: "10-15", label: "10–15 minutes", maxMinutes: 15 },
  { id: "15-30", label: "15–30 minutes", maxMinutes: 30 },
  { id: "30-45", label: "30–45 minutes", maxMinutes: 45 },
  { id: "45-60", label: "45–60 minutes", maxMinutes: 60 },
  { id: "60-plus", label: "More than 60 minutes", maxMinutes: 240 },
] as const;
export type CookingTimePreferenceId =
  (typeof COOKING_TIME_PREFERENCES)[number]["id"];

export function cookingTimePreference(id: string) {
  return COOKING_TIME_PREFERENCES.find((c) => c.id === id);
}

// ---------------------------------------------------------------------------
// MY KITCHEN EQUIPMENT — appliances and basic tools users can own.
// The list is a starter set: users can add custom items (id "custom:<name>").
// ---------------------------------------------------------------------------
export const APPLIANCES = [
  { id: "rice-cooker", label: "Rice cooker" },
  { id: "air-fryer", label: "Air fryer" },
  { id: "microwave", label: "Microwave" },
  { id: "oven", label: "Conventional oven" },
  { id: "toaster-oven", label: "Toaster oven" },
  { id: "blender", label: "Blender" },
  { id: "food-processor", label: "Food processor" },
  { id: "pressure-cooker", label: "Pressure cooker" },
  { id: "slow-cooker", label: "Slow cooker" },
  { id: "electric-kettle", label: "Electric kettle" },
  { id: "steamer", label: "Steamer" },
  { id: "electric-grill", label: "Electric grill" },
  { id: "induction-cooker", label: "Induction cooker" },
] as const;
export type ApplianceId = (typeof APPLIANCES)[number]["id"];

export const BASIC_EQUIPMENT = [
  { id: "frying-pan", label: "Frying pan" },
  { id: "saucepan", label: "Saucepan" },
  { id: "cooking-pot", label: "Cooking pot" },
  { id: "wok", label: "Wok" },
  { id: "knife", label: "Knife" },
  { id: "chopping-board", label: "Chopping board" },
  { id: "mixing-bowl", label: "Mixing bowl" },
  { id: "measuring-cup", label: "Measuring cup" },
  { id: "steamer-basket", label: "Steamer basket" },
  { id: "baking-tray", label: "Baking tray" },
] as const;
export type BasicEquipmentId = (typeof BASIC_EQUIPMENT)[number]["id"];

/** All known equipment labels, id → label (incl. lookups for custom ids). */
export function equipmentLabel(id: string): string {
  const appliance = APPLIANCES.find((a) => a.id === id);
  if (appliance) return appliance.label;
  const basic = BASIC_EQUIPMENT.find((b) => b.id === id);
  if (basic) return basic.label;
  if (id.startsWith("custom:")) return id.slice(7);
  return id;
}

export const MATCH_FILTERS = [
  { id: "all", label: "Show all suitable", maxMissing: 99 },
  { id: "only-available", label: "Use only available ingredients", maxMissing: 0 },
  { id: "allow-1-2", label: "Allow 1–2 missing", maxMissing: 2 },
] as const;
export type MatchFilterId = (typeof MATCH_FILTERS)[number]["id"];

export const COOKING_STYLES = [
  { id: "one-pot", label: "One-pot meals" },
  { id: "minimal-washing", label: "Minimal washing" },
  { id: "no-oven", label: "No oven required" },
  { id: "no-fry", label: "No-fry meals" },
  { id: "quick", label: "Quick meals" },
  { id: "vegetarian", label: "Vegetarian" },
  { id: "high-protein", label: "High-protein" },
] as const;
export type CookingStyleId = (typeof COOKING_STYLES)[number]["id"];

// Lazy Cooking Mode effort levels (Feature G)
export const EFFORT_LEVELS = [
  {
    id: "bare-minimum",
    label: "Bare Minimum",
    description: "One-pot, minimal prep, minimal washing",
  },
  {
    id: "easy",
    label: "Easy Cooking",
    description: "Simple prep, about 3–5 main steps",
  },
  {
    id: "adventurous",
    label: "Feeling Adventurous",
    description: "Elaborate, more prep, experiment",
  },
] as const;
export type EffortLevel = (typeof EFFORT_LEVELS)[number]["id"];

// Meal cost is an estimate without a live price source — always label it.
export const COST_DISCLAIMER =
  "Cost is a rough estimate based on typical Malaysian grocery prices, not a live price source.";

export const IMAGE_CONSTRAINTS = {
  maxFiles: 5,
  maxSizeBytes: 8 * 1024 * 1024, // 8 MB per image (pre-compression)
  /** Client-side compression target: longest edge in pixels. */
  maxEdgePx: 1600,
  acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/heic"],
} as const;

export const USAGE_EVENT_TYPES = [
  "scan_started",
  "image_uploaded",
  "ingredient_detection_completed",
  "ingredients_confirmed",
  "ingredient_added",
  "ingredient_removed",
  "recipe_generation_started",
  "recipes_generated",
  "recipe_selected",
  "cooking_started",
  "cooking_step_completed",
  "cooking_completed",
  "shopping_item_added",
  "shopping_item_removed",
  "shopping_item_purchased",
] as const;
export type UsageEventType = (typeof USAGE_EVENT_TYPES)[number];
