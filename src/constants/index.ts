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
  "Other",
] as const;
export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number];

export const DIFFICULTY_LEVELS = ["Easy", "Medium", "Hard"] as const;
export type Difficulty = (typeof DIFFICULTY_LEVELS)[number];

export const CUISINES = [
  "Malaysian",
  "Asian",
  "Western",
  "Fusion",
  "Other",
] as const;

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

export const TIME_OPTIONS = [10, 15, 30, 45, 60] as const; // minutes

export const BUDGET_OPTIONS = [5, 10, 15, 20] as const; // RM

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
