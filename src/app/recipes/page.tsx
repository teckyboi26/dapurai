"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChefHat,
  Clock3,
  Loader2,
  RefreshCw,
  Sparkles,
  UtensilsCrossed,
  Wallet,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  COST_DISCLAIMER,
  COOKING_TIME_PREFERENCES,
  CUISINE_OPTIONS,
  equipmentLabel,
  type CuisineOptionId,
} from "@/constants";
import { recipeImage } from "@/lib/cuisine-images";
import { CircularCuisineExplorer } from "@/components/motion/circular-carousel";
import { track } from "@/lib/client/session";
import { loadPrefs, type KitchenPrefs, EMPTY_PREFS } from "@/lib/client/preferences";
import { useHydrated } from "@/lib/client/use-hydrated";
import type { Recipe } from "@/validations/recipe";

const RECIPES_KEY = "dapurai:recipes";
const INVENTORY_KEY = "dapurai:inventory";
const SELECTED_KEY = "dapurai:selected-recipe";
const FILTER_PREFS_KEY = "dapurai:filter-prefs";

/** Confirmed inventory item (persisted across cuisine switches). */
interface InventoryIngredient {
  id: string;
  name: string;
  category: string;
  quantity_estimate: string;
  storage_location?: string;
}

type Filters = {
  cuisine: CuisineOptionId;
  time: string;
  difficulty: string;
  budget: string;
  match: string;
  styles: string[];
};

const DEFAULT_FILTERS: Filters = {
  cuisine: "all",
  time: "any",
  difficulty: "any",
  budget: "any",
  match: "all",
  styles: [],
};

/** Read-once inventory from localStorage (the confirmed ingredient list). */
function loadInventory(): InventoryIngredient[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(INVENTORY_KEY) ?? "[]") as InventoryIngredient[];
  } catch {
    return [];
  }
}

/** Read-once initial recipes from the session store (from confirm step). */
function loadInitialRecipes(): { recipes: Recipe[]; summary: string } {
  if (typeof window === "undefined") return { recipes: [], summary: "" };
  try {
    const raw = sessionStorage.getItem(RECIPES_KEY);
    if (raw) {
      const data = JSON.parse(raw) as { recipes: Recipe[]; summary?: string };
      return { recipes: data.recipes ?? [], summary: data.summary ?? "" };
    }
  } catch {
    // corrupt payload
  }
  return { recipes: [], summary: "" };
}

/** Read-once saved filter preferences (survive navigation/refresh). */
function loadInitialFilters(): Filters {
  if (typeof window === "undefined") return DEFAULT_FILTERS;
  try {
    const raw = localStorage.getItem(FILTER_PREFS_KEY);
    if (raw) return { ...DEFAULT_FILTERS, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return DEFAULT_FILTERS;
}

export default function RecipesPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  // SSR-consistent defaults during hydration; storage values after mount.
  const [inventory, setInventory] = useState<InventoryIngredient[]>([]);
  const [initial, setInitial] = useState<{ recipes: Recipe[]; summary: string }>({ recipes: [], summary: "" });
  const [kitchenPrefs, setKitchenPrefs] = useState<KitchenPrefs>(EMPTY_PREFS);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);

  useEffect(() => {
    if (!hydrated) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time post-hydration storage load
    setInventory(loadInventory());
    setInitial(loadInitialRecipes());
    setKitchenPrefs(loadPrefs());
    setFilters(loadInitialFilters());
  }, [hydrated]);
  const [recipes, setRecipes] = useState<Recipe[]>(initial.recipes);
  const [summary, setSummary] = useState(initial.summary);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);

  // Kitchen equipment → human-readable list sent to the AI.
  const ownedEquipment = useMemo(
    () =>
      [...kitchenPrefs.appliances, ...kitchenPrefs.basic_equipment].map(
        equipmentLabel
      ),
    [kitchenPrefs]
  );

  // The user's saved time preference pre-fills the time filter (still
  // changeable per session).
  const defaultTimeFromPrefs = kitchenPrefs.cooking_time_preference
    ? String(
        COOKING_TIME_PREFERENCES.find(
          (c) => c.id === kitchenPrefs.cooking_time_preference
        )?.maxMinutes ?? "any"
      )
    : "any";
  const effectiveTimeFilter =
    filters.time !== "any" ? filters.time : defaultTimeFromPrefs;

  const persistFilters = (next: Filters) => {
    setFilters(next);
    try {
      localStorage.setItem(FILTER_PREFS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  // ------------------------------------------------------------------
  // Recipe generation — cuisine changes REGENERATE via the AI, reusing
  // the confirmed inventory + kitchen equipment. No re-upload ever.
  // ------------------------------------------------------------------
  const generate = useCallback(
    async (cuisine: CuisineOptionId, currentFilters: Filters) => {
      if (inventory.length === 0) return;
      setGenerating(true);
      setError(null);
      try {
        const res = await fetch("/api/recipes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ingredients: inventory.map((i) => ({
              name: i.name,
              category: i.category,
              quantity: i.quantity_estimate,
            })),
            cuisine,
            servings: 2,
            equipment: ownedEquipment,
            budget_rm: currentFilters.budget !== "any" ? Number(currentFilters.budget) : null,
            max_total_time_minutes:
              effectiveTimeFilter !== "any" ? Number(effectiveTimeFilter) : null,
            cooking_styles: currentFilters.styles,
            max_missing_ingredients:
              currentFilters.match === "only-available"
                ? 0
                : currentFilters.match === "allow-1-2"
                  ? 2
                  : null,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Could not generate recipes.");
        setRecipes(data.recipes ?? []);
        setSummary(data.summary ?? "");
        void track("recipes_generated", {
          cuisine,
          count: data.recipes?.length ?? 0,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not generate recipes.");
      } finally {
        setGenerating(false);
      }
    },
    [inventory, ownedEquipment, effectiveTimeFilter]
  );

  const selectCuisine = (id: CuisineOptionId) => {
    persistFilters({ ...filters, cuisine: id });
    void generate(id, filters);
  };

  const toggleStyle = (styleId: string) => {
    const next = {
      ...filters,
      styles: filters.styles.includes(styleId)
        ? filters.styles.filter((s) => s !== styleId)
        : [...filters.styles, styleId],
    };
    persistFilters(next);
    if (inventory.length > 0) void generate(next.cuisine, next);
  };

  // ------------------------------------------------------------------
  // Client-side refinement of the AI results (difficulty + match).
  // ------------------------------------------------------------------
  const visible = useMemo(() => {
    let list = [...recipes];
    if (filters.difficulty !== "any") {
      list = list.filter((r) => r.difficulty === filters.difficulty);
    }
    switch (filters.match) {
      case "only-available":
        list = list.filter((r) => r.missing_ingredients.length === 0);
        break;
      case "allow-1-2":
        list = list.filter((r) => r.missing_ingredients.length <= 2);
        break;
    }
    list.sort((a, b) => b.ingredient_match_percentage - a.ingredient_match_percentage);
    return list;
  }, [recipes, filters]);

  const openRecipe = (recipe: Recipe) => {
    void track("recipe_selected", { name: recipe.recipe_name, cuisine: recipe.cuisine });
    try {
      sessionStorage.setItem(SELECTED_KEY, JSON.stringify(recipe));
    } catch {
      // storage full — navigation still works, detail falls back gracefully
    }
    router.push(`/recipes/${encodeURIComponent(recipe.recipe_name)}`);
  };

  const hasInventory = inventory.length > 0;

  return (
    <div className="flex flex-col gap-5">
      {/* ------------------------------------------------ header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
          What can you cook today?
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Discover meals you can make with what&apos;s already in your kitchen.
          {hasInventory && (
            <span className="font-medium text-foreground">
              {" "}
              {inventory.length} ingredients
            </span>
          )}
          {ownedEquipment.length > 0 && (
            <span className="font-medium text-foreground">
              {" "}
              · {ownedEquipment.length} kitchen items ready.
            </span>
          )}
        </p>
      </div>

      {/* ------------------------------------------------ cuisine selector */}
      <section aria-label="Cuisine selector" className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Spin to choose a cuisine
          </h2>
          {!hasInventory && (
            <Link href="/kitchen/scanner" className="text-xs text-primary underline underline-offset-2">
              Scan your kitchen first
            </Link>
          )}
        </div>

        {/* Signature interaction: rotating circular cuisine explorer.
            mt-2 gives the rotating cards clearance below the heading. */}
        <CircularCuisineExplorer
          selected={filters.cuisine}
          onSelect={selectCuisine}
          disabled={generating}
        />

        {/* Special modes — clearly OUTSIDE the ring's visual area, in a
            bordered strip so nothing can overlap the rotating cards. */}
        <div className="relative z-10 mt-3 flex flex-wrap justify-center gap-2 border-t border-border/60 bg-background pt-4">
          {CUISINE_OPTIONS.filter((c) => ["random", "surprise", "all"].includes(c.id)).map((c) => {
            const active = filters.cuisine === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => selectCuisine(c.id)}
                disabled={generating}
                aria-pressed={active}
                className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all disabled:opacity-60 ${
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "border border-border bg-card text-foreground hover:border-primary/40"
                }`}
              >
                <Sparkles className="size-3.5" />
                {c.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* ------------------------------------------------ filter drawer */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 bg-background py-1">
        <Button variant="outline" size="sm" onClick={() => setFilterOpen(true)}>
          <SlidersHorizontal className="size-3.5" data-icon="inline-start" />
          Filters
          {(filters.time !== "any" ||
            filters.difficulty !== "any" ||
            filters.budget !== "any" ||
            filters.match !== "all" ||
            filters.styles.length > 0) && (
            <Badge variant="secondary" className="ml-1 h-4 px-1 text-[0.6rem]">
              active
            </Badge>
          )}
        </Button>
        {(filters.time !== "any" ||
          filters.difficulty !== "any" ||
          filters.budget !== "any" ||
          filters.match !== "all" ||
          filters.styles.length > 0) && (
          <button
            type="button"
            onClick={() => {
              const next = {
                ...filters,
                time: "any",
                difficulty: "any",
                budget: "any",
                match: "all",
                styles: [],
              };
              persistFilters(next);
              if (hasInventory) void generate(next.cuisine, next);
            }}
            className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Right-side filter drawer — slide-in panel, all filters in one place */}
      <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 p-0 sm:max-w-sm"
        >
          <div className="flex items-center justify-between border-b p-4">
            <div>
              <h2 className="font-semibold">Recipe filters</h2>
              <p className="text-xs text-muted-foreground">
                Applied instantly — recipes regenerate with your inventory.
              </p>
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-4">
            <div className="grid gap-2">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Cooking time
              </Label>
              <Select
                value={filters.time}
                onValueChange={(v) => {
                  const next = { ...filters, time: v ?? "any" };
                  persistFilters(next);
                  if (hasInventory) void generate(next.cuisine, next);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Any time" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Any time</SelectItem>
                  {COOKING_TIME_PREFERENCES.map((c) => (
                    <SelectItem key={c.id} value={String(c.maxMinutes)}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Difficulty
              </Label>
              <Select
                value={filters.difficulty}
                onValueChange={(v) => persistFilters({ ...filters, difficulty: v ?? "any" })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Any difficulty" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Any difficulty</SelectItem>
                  <SelectItem value="Beginner">Beginner</SelectItem>
                  <SelectItem value="Easy">Easy</SelectItem>
                  <SelectItem value="Intermediate">Intermediate</SelectItem>
                  <SelectItem value="Advanced">Advanced</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Budget
              </Label>
              <Select
                value={filters.budget}
                onValueChange={(v) => {
                  const next = { ...filters, budget: v ?? "any" };
                  persistFilters(next);
                  if (hasInventory) void generate(next.cuisine, next);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Any budget" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Any budget</SelectItem>
                  <SelectItem value="5">Under RM5</SelectItem>
                  <SelectItem value="10">Under RM10</SelectItem>
                  <SelectItem value="15">Under RM15</SelectItem>
                  <SelectItem value="20">Under RM20</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Ingredient match
              </Label>
              <Select
                value={filters.match}
                onValueChange={(v) => persistFilters({ ...filters, match: v ?? "all" })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Any match" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Show all suitable</SelectItem>
                  <SelectItem value="only-available">Only available ingredients</SelectItem>
                  <SelectItem value="allow-1-2">Allow 1–2 missing</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Cooking style
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "one-pot", label: "One-pot" },
                  { id: "minimal-washing", label: "Minimal washing" },
                  { id: "no-oven", label: "No oven" },
                  { id: "no-fry", label: "No-fry" },
                  { id: "quick", label: "Quick" },
                  { id: "vegetarian", label: "Vegetarian" },
                  { id: "high-protein", label: "High-protein" },
                ].map((s) => {
                  const active = filters.styles.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleStyle(s.id)}
                      aria-pressed={active}
                      className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                      }`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {ownedEquipment.length > 0 && (
              <div className="rounded-lg bg-secondary/60 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Using your kitchen
                </p>
                <p className="mt-1 text-sm">{ownedEquipment.join(", ")}</p>
              </div>
            )}
          </div>

          <div className="border-t p-4">
            <Button className="w-full" onClick={() => setFilterOpen(false)}>
              Done
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* ------------------------------------------------ states */}
      {generating && (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="text-sm font-medium">Cooking up ideas…</p>
          <p className="text-xs text-muted-foreground">
            Using your {inventory.length} ingredients ·{" "}
            {CUISINE_OPTIONS.find((c) => c.id === filters.cuisine)?.label}
          </p>
        </div>
      )}

      {!generating && error && (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-sm text-destructive">{error}</p>
            <Button variant="outline" onClick={() => void generate(filters.cuisine, filters)}>
              <RefreshCw className="size-4" data-icon="inline-start" />
              Try again
            </Button>
          </CardContent>
        </Card>
      )}

      {!generating && !error && !hasInventory && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UtensilsCrossed className="size-5 text-primary" />
              No ingredients yet
            </CardTitle>
            <CardDescription>
              Scan your kitchen — the AI identifies what you have, then you pick a
              cuisine and get recipes that fit.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button render={<Link href="/kitchen/scanner" />}>Scan My Kitchen</Button>
          </CardContent>
        </Card>
      )}

      {!generating && !error && hasInventory && recipes.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-sm text-muted-foreground">
              No recipes yet — pick a cuisine above to generate ideas.
            </p>
          </CardContent>
        </Card>
      )}

      {/* ------------------------------------------------ recipe results */}
      {!generating && recipes.length > 0 && (
        <>
          {summary && <p className="animate-rise text-sm text-muted-foreground">{summary}</p>}
          <motion.ul layout className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {visible.map((recipe, idx) => (
                <motion.li
                  key={`${recipe.recipe_name}-${idx}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.25, delay: Math.min(idx, 8) * 0.04 }}
                >
                  <button type="button" onClick={() => openRecipe(recipe)} className="group h-full w-full text-left">
                    <Card className="h-full overflow-hidden transition-shadow hover:shadow-md">
                      <div className="relative aspect-[16/9] overflow-hidden" style={{ viewTransitionName: `recipe-${recipe.recipe_name}`.replace(/[^a-zA-Z0-9-]/g, "") }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={recipeImage(recipe.recipe_name)}
                          alt={recipe.recipe_name}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                        <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between gap-2 p-3">
                          <div>
                            <Badge variant="secondary" className="mb-1.5 backdrop-blur-sm">
                              {recipe.cuisine}
                              {recipe.cuisine_style ? ` · ${recipe.cuisine_style}` : ""}
                            </Badge>
                            <p className="text-base font-semibold text-white">
                              {recipe.recipe_name}
                            </p>
                          </div>
                          <span className="rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-foreground backdrop-blur-sm">
                            {recipe.ingredient_match_percentage}% match
                          </span>
                        </div>
                      </div>
                      <CardContent className="flex flex-col gap-2.5 pt-4">
                        <p className="line-clamp-2 text-sm text-muted-foreground">
                          {recipe.description}
                        </p>
                        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Clock3 className="size-3.5" />
                            {recipe.preparation_time_minutes}m prep ·{" "}
                            {recipe.cooking_time_minutes}m cook ·{" "}
                            <span className="font-medium text-foreground">
                              {recipe.preparation_time_minutes + recipe.cooking_time_minutes} min total
                            </span>
                          </span>
                          <span className="flex items-center gap-1">
                            <ChefHat className="size-3.5" />
                            {recipe.difficulty}
                          </span>
                          <span className="flex items-center gap-1">
                            <Wallet className="size-3.5" />
                            {recipe.missing_ingredients.length === 0
                              ? "RM0 — you have everything"
                              : `~RM${recipe.estimated_cost_rm.toFixed(2)} to buy`}
                          </span>
                        </div>
                        {recipe.required_appliances?.length > 0 && (
                          <p className="text-xs text-muted-foreground">
                            Uses: {recipe.required_appliances.join(", ")}
                          </p>
                        )}
                        {recipe.appliance_note && (
                          <p className="rounded-md bg-accent/60 px-2 py-1.5 text-xs text-accent-foreground">
                            {recipe.appliance_note}
                          </p>
                        )}
                        {recipe.missing_ingredients.length > 0 && (
                          <p className="text-xs text-muted-foreground">
                            Missing: {recipe.missing_ingredients.map((m) => m.name).join(", ")}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
          <p className="text-xs text-muted-foreground">{COST_DISCLAIMER}</p>
        </>
      )}
    </div>
  );
}
