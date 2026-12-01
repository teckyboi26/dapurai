"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock3,
  ChefHat,
  ListPlus,
  Play,
  ShoppingCart,
  Timer,
  Wallet,
  Lightbulb,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { COST_DISCLAIMER } from "@/constants";
import type { Recipe } from "@/validations/recipe";

const SELECTED_KEY = "dapurai:selected-recipe";
const SHOPPING_KEY = "dapurai:shopping-list";

interface ShoppingItem {
  id: string;
  name: string;
  quantity: string;
  estimated_price_rm: number | null;
  is_purchased: boolean;
}

export default function RecipeDetailPage({
  params,
}: {
  params: Promise<{ name: string }>;
}) {
  const [recipeName, setRecipeName] = useState<string | null>(null);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [cooking, setCooking] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  const [addedToList, setAddedToList] = useState(false);

  useEffect(() => {
    // Read the recipe name from the URL (client-side; recipe body comes
    // from sessionStorage, so no server data access is needed here).
    const name = decodeURIComponent(
      window.location.pathname.split("/").pop() ?? ""
    );
    setRecipeName(name);
    const raw = sessionStorage.getItem(SELECTED_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Recipe;
        if (parsed.recipe_name === name) {
          setRecipe(parsed);
        }
      } catch {
        // corrupt
      }
    }
  }, []);

  const allDone = useMemo(
    () =>
      recipe !== null && completedSteps.size === recipe.instructions.length,
    [recipe, completedSteps]
  );

  const toggleStep = (i: number) => {
    setCompletedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
    if (recipe && !completedSteps.has(i)) {
      void track("cooking_step_completed", {
        recipe: recipe.recipe_name,
        step: i + 1,
        total: recipe.instructions.length,
      });
      if (i === 0) {
        void track("cooking_started", { recipe: recipe.recipe_name });
      }
      if (i === recipe.instructions.length - 1) {
        void track("cooking_completed", { recipe: recipe.recipe_name });
      }
    }
  };

  const addMissingToList = () => {
    if (!recipe || recipe.missing_ingredients.length === 0) return;
    const existing: ShoppingItem[] = JSON.parse(
      localStorage.getItem(SHOPPING_KEY) ?? "[]"
    ) as ShoppingItem[];
    const byName = new Map(existing.map((i) => [i.name.toLowerCase(), i]));
    for (const missing of recipe.missing_ingredients) {
      byName.set(missing.name.toLowerCase(), {
        id: crypto.randomUUID(),
        name: missing.name,
        quantity: missing.quantity,
        estimated_price_rm: missing.estimated_price_rm,
        is_purchased: false,
      });
    }
    const next = Array.from(byName.values());
    localStorage.setItem(SHOPPING_KEY, JSON.stringify(next));
    setAddedToList(true);
    void track("shopping_item_added", {
      recipe: recipe.recipe_name,
      items: recipe.missing_ingredients.length,
    });
  };

  if (!recipe) {
    return (
      <div className="flex flex-col items-center gap-4 py-20 text-center">
        <p className="text-sm text-muted-foreground">
          Recipe not found — it may have expired. Go back and pick one again.
        </p>
        <Button variant="outline" render={<a href="/recipes" />}>
          <ArrowLeft className="size-4" data-icon="inline-start" />
          Back to recipes
        </Button>
      </div>
    );
  }

  const totalTime = recipe.preparation_time_minutes + recipe.cooking_time_minutes;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Button
            variant="ghost"
            size="sm"
            className="mb-2 -ml-2 text-muted-foreground"
            render={<a href="/recipes" />}
          >
            <ArrowLeft className="size-4" data-icon="inline-start" />
            Back
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight">
            {recipeName ?? recipe.recipe_name}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            {recipe.description}
          </p>
        </div>
        <Badge
          variant={recipe.ingredient_match_percentage >= 80 ? "default" : "secondary"}
          className="shrink-0"
        >
          {recipe.ingredient_match_percentage}% match
        </Badge>
      </div>

      {/* Meta row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { icon: Clock3, label: "Prep", value: `${recipe.preparation_time_minutes} min` },
          { icon: Timer, label: "Cooking", value: `${recipe.cooking_time_minutes} min` },
          { icon: ChefHat, label: "Difficulty", value: recipe.difficulty },
          { icon: Wallet, label: "To buy", value: recipe.missing_ingredients.length === 0 ? "RM0" : `~RM${recipe.estimated_cost_rm.toFixed(2)}` },
        ].map((meta) => (
          <Card key={meta.label} size="sm">
            <CardContent className="flex items-center gap-2.5 pt-1">
              <meta.icon className="size-4 text-primary" />
              <div>
                <p className="text-[0.7rem] text-muted-foreground">{meta.label}</p>
                <p className="text-sm font-medium">{meta.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Ingredients + missing */}
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Ingredients</CardTitle>
              <CardDescription>
                For {recipe.servings} serving{recipe.servings > 1 ? "s" : ""}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-2">
                {recipe.available_ingredients.map((ing, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 text-sm">
                    <span className="capitalize">{ing.name}</span>
                    <span className="text-muted-foreground">{ing.quantity}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {recipe.missing_ingredients.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Missing ingredients</CardTitle>
                <CardDescription>
                  Not in your kitchen — buy only these.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <ul className="flex flex-col gap-2">
                  {recipe.missing_ingredients.map((ing, i) => (
                    <li key={i} className="flex items-center justify-between gap-2 text-sm">
                      <span className="capitalize">{ing.name}</span>
                      <span className="text-muted-foreground">
                        {ing.quantity}
                        {ing.estimated_price_rm !== null &&
                          ` · ~RM${ing.estimated_price_rm.toFixed(2)}`}
                      </span>
                    </li>
                  ))}
                </ul>
                <Button
                  variant={addedToList ? "secondary" : "default"}
                  onClick={addMissingToList}
                  disabled={addedToList}
                >
                  {addedToList ? (
                    <>
                      <CheckCircle2 className="size-4" data-icon="inline-start" />
                      Added to shopping list
                    </>
                  ) : (
                    <>
                      <ListPlus className="size-4" data-icon="inline-start" />
                      Add missing to shopping list
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          )}

          {recipe.equipment.length > 0 && (
            <Card size="sm">
              <CardHeader>
                <CardDescription>Equipment</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {recipe.equipment.map((eq) => (
                  <Badge key={eq} variant="outline">{eq}</Badge>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Instructions / cooking mode */}
        <div className="flex flex-col gap-4 lg:col-span-2">
          {!cooking ? (
            <Card>
              <CardHeader>
                <CardTitle>Instructions</CardTitle>
                <CardDescription>
                  {recipe.instructions.length} steps · {totalTime} minutes total
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <ol className="flex flex-col gap-3">
                  {recipe.instructions.map((step, i) => (
                    <li key={i} className="flex gap-3 text-sm">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-medium text-secondary-foreground">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
                <Button size="lg" className="h-12 text-base" onClick={() => setCooking(true)}>
                  <Play className="size-5" data-icon="inline-start" />
                  Start Cooking
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle>Cooking mode</CardTitle>
                    <CardDescription>
                      Step {currentStep + 1} of {recipe.instructions.length}
                      {completedSteps.size > 0 &&
                        ` · ${completedSteps.size} done`}
                    </CardDescription>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setCooking(false)}>
                    Exit
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <div className="rounded-xl bg-secondary/60 p-5">
                  <p className="text-[0.7rem] font-medium uppercase tracking-wide text-muted-foreground">
                    Step {currentStep + 1}
                  </p>
                  <p className="mt-2 text-lg leading-relaxed">
                    {recipe.instructions[currentStep]}
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <Button
                    variant="outline"
                    onClick={() => setCurrentStep((s) => Math.max(0, s - 1))}
                    disabled={currentStep === 0}
                  >
                    <ChevronLeft className="size-4" data-icon="inline-start" />
                    Previous
                  </Button>
                  {currentStep < recipe.instructions.length - 1 ? (
                    <Button
                      onClick={() => {
                        toggleStep(currentStep);
                        setCurrentStep((s) => s + 1);
                      }}
                    >
                      Complete &amp; next
                      <ChevronRight className="size-4" data-icon="inline-end" />
                    </Button>
                  ) : (
                    <Button
                      onClick={() => toggleStep(currentStep)}
                      variant={allDone ? "secondary" : "default"}
                    >
                      <CheckCircle2 className="size-4" data-icon="inline-start" />
                      {allDone ? "All steps done — enjoy!" : "Finish cooking"}
                    </Button>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {recipe.instructions.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setCurrentStep(i)}
                      className="flex size-7 items-center justify-center rounded-full text-xs transition-colors"
                      aria-label={`Go to step ${i + 1}`}
                      style={{
                        background: completedSteps.has(i)
                          ? "var(--color-primary)"
                          : i === currentStep
                            ? "var(--color-secondary)"
                            : "var(--color-muted)",
                        color: completedSteps.has(i)
                          ? "var(--color-primary-foreground)"
                          : i === currentStep
                            ? "var(--color-secondary-foreground)"
                            : "var(--color-muted-foreground)",
                      }}
                    >
                      {completedSteps.has(i) ? <Check className="size-3.5" /> : i + 1}
                    </button>
                  ))}
                </div>

                {recipe.tips.length > 0 && (
                  <>
                    <Separator />
                    <div className="flex items-start gap-2 text-sm text-muted-foreground">
                      <Lightbulb className="mt-0.5 size-4 shrink-0 text-accent-foreground" />
                      <p>{recipe.tips.join(" · ")}</p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {recipe.cost_is_estimated && (
            <p className="text-xs text-muted-foreground">
              {COST_DISCLAIMER} {recipe.cost_note}
            </p>
          )}
        </div>
      </div>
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
