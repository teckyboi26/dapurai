"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChefHat,
  Clock3,
  Loader2,
  RefreshCw,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { COST_DISCLAIMER } from "@/constants";
import type { Recipe } from "@/validations/recipe";

type SortMode =
  | "match"
  | "fastest"
  | "cheapest"
  | "easiest";
type CuisineFilter = "all" | "Malaysian" | "Asian" | "Vegetarian";

const RECIPES_KEY = "dapurai:recipes";
const SELECTED_KEY = "dapurai:selected-recipe";

export default function RecipesPage() {
  const router = useRouter();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<string>("match");
  const [cuisine, setCuisine] = useState<string>("all");

  useEffect(() => {
    const raw = sessionStorage.getItem(RECIPES_KEY);
    if (raw) {
      try {
        const data = JSON.parse(raw) as { recipes: Recipe[]; summary?: string };
        setRecipes(data.recipes ?? []);
        setSummary(data.summary ?? "");
      } catch {
        // corrupt payload
      }
    }
    setLoading(false);
  }, []);

  const difficultyOrder = { Easy: 0, Medium: 1, Hard: 2 } as const;

  const visible = useMemo(() => {
    let list = [...recipes];
    if (cuisine === "Malaysian") {
      list = list.filter((r) => r.cuisine.toLowerCase().includes("malaysian"));
    } else if (cuisine === "Asian") {
      list = list.filter((r) => r.cuisine.toLowerCase().includes("asian") || r.cuisine.toLowerCase().includes("malaysian"));
    } else if (cuisine === "Vegetarian") {
      // heuristic: no meat/fish keywords in ingredients
      const meat = /\b(chicken|ayam|beef|daging|pork|fish|ikan|prawn|udang|squid|sotong|minced meat|lamb)\b/i;
      list = list.filter(
        (r) =>
          !meat.test(r.available_ingredients.map((i) => i.name).join(" ")) &&
          !meat.test(r.missing_ingredients.map((i) => i.name).join(" "))
      );
    }
    switch (sort) {
      case "fastest":
        list.sort(
          (a, b) =>
            a.preparation_time_minutes + a.cooking_time_minutes -
            (b.preparation_time_minutes + b.cooking_time_minutes)
        );
        break;
      case "cheapest":
        list.sort((a, b) => a.estimated_cost_rm - b.estimated_cost_rm);
        break;
      case "easiest":
        list.sort(
          (a, b) => difficultyOrder[a.difficulty] - difficultyOrder[b.difficulty]
        );
        break;
      default:
        list.sort((a, b) => b.ingredient_match_percentage - a.ingredient_match_percentage);
    }
    return list;
  }, [recipes, sort, cuisine]);

  const openRecipe = (recipe: Recipe) => {
    void track("recipe_selected", { name: recipe.recipe_name });
    sessionStorage.setItem(SELECTED_KEY, JSON.stringify(recipe));
    router.push(`/recipes/${encodeURIComponent(recipe.recipe_name)}`);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Discover Recipes
          </h1>
          <p className="text-sm text-muted-foreground">
            {recipes.length > 0
              ? `${recipes.length} ideas matched to your kitchen${summary ? ` — ${summary}` : ""}`
              : "Scan your kitchen to get meal ideas."}
          </p>
        </div>
        <Button
          variant="outline"
          render={<a href="/kitchen/scanner" />}
        >
          <RefreshCw className="size-4" data-icon="inline-start" />
          New scan
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <Select value={sort} onValueChange={(v) => setSort(v ?? "match")}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="match">Best ingredient match</SelectItem>
            <SelectItem value="fastest">Fastest to prepare</SelectItem>
            <SelectItem value="cheapest">Cheapest</SelectItem>
            <SelectItem value="easiest">Easiest</SelectItem>
          </SelectContent>
        </Select>
        <Select value={cuisine} onValueChange={(v) => setCuisine(v ?? "all")}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Cuisine" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All cuisines</SelectItem>
            <SelectItem value="Malaysian">Malaysian</SelectItem>
            <SelectItem value="Asian">Asian</SelectItem>
            <SelectItem value="Vegetarian">Vegetarian</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {visible.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UtensilsCrossed className="size-5 text-primary" />
              No recipes yet
            </CardTitle>
            <CardDescription>
              Scan or add your ingredients first — DapurAI will suggest
              Malaysian dishes matched to what you have.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button render={<a href="/kitchen/scanner" />}>
              Scan My Kitchen
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <ul className="grid gap-4 sm:grid-cols-2">
            {visible.map((recipe, idx) => (
              <li key={`${recipe.recipe_name}-${idx}`}>
                <button
                  type="button"
                  onClick={() => openRecipe(recipe)}
                  className="w-full text-left"
                >
                  <Card className="h-full transition-shadow hover:shadow-md">
                    <CardHeader>
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle>{recipe.recipe_name}</CardTitle>
                        <Badge
                          variant={recipe.ingredient_match_percentage >= 80 ? "default" : "secondary"}
                        >
                          {recipe.ingredient_match_percentage}% match
                        </Badge>
                      </div>
                      <CardDescription>{recipe.description}</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-3">
                      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock3 className="size-3.5" />
                          {recipe.preparation_time_minutes + recipe.cooking_time_minutes} min total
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
                        <span>{recipe.cuisine}</span>
                      </div>
                      {recipe.missing_ingredients.length > 0 && (
                        <p className="text-xs text-muted-foreground">
                          Missing: {recipe.missing_ingredients.map((m) => m.name).join(", ")}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">{COST_DISCLAIMER}</p>
        </>
      )}
    </div>
  );
}

async function track(eventType: string, data: Record<string, unknown>) {
  const KEY = "dapurai:session-id";
  let id = sessionStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(KEY, id);
  }
  try {
    await fetch("/api/usage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_type: eventType,
        session_id: id,
        event_data: data,
      }),
    });
  } catch {
    // ignored
  }
}
