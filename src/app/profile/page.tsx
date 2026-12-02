"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Blender,
  Cable,
  ChefHat,
  Check,
  CookingPot,
  Fan,
  Flame,
  ForkKnife,
  Microwave,
  Plus,
  Sparkles,
  Timer,
  UtensilsCrossed,
  UserRound,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  APPLIANCES,
  BASIC_EQUIPMENT,
  COOKING_TIME_PREFERENCES,
} from "@/constants";
import { loadPrefs, savePrefs, type KitchenPrefs, EMPTY_PREFS } from "@/lib/client/preferences";
import { useHydrated } from "@/lib/client/use-hydrated";
import { track } from "@/lib/client/session";

/** Lucide icon per appliance — fallback Cable for anything unmapped. */
const APPLIANCE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "rice-cooker": CookingPot,
  "air-fryer": Fan,
  microwave: Microwave,
  oven: ChefHat,
  "toaster-oven": ChefHat,
  blender: Blender,
  "food-processor": Blender,
  "pressure-cooker": CookingPot,
  "slow-cooker": CookingPot,
  "electric-kettle": CookingPot,
  steamer: Fan,
  "electric-grill": Flame,
  "induction-cooker": Flame,
};

const EQUIPMENT_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "frying-pan": CookingPot,
  saucepan: CookingPot,
  "cooking-pot": CookingPot,
  wok: CookingPot,
  knife: ForkKnife,
  "chopping-board": UtensilsCrossed,
  "mixing-bowl": UtensilsCrossed,
  "measuring-cup": CookingPot,
  "steamer-basket": Fan,
  "baking-tray": ChefHat,
};

export default function ProfilePage() {
  const hydrated = useHydrated();
  const [prefs, setPrefs] = useState<KitchenPrefs>(EMPTY_PREFS);

   
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time post-hydration storage load
    if (hydrated) setPrefs(loadPrefs());
  }, [hydrated]);
  const [customName, setCustomName] = useState("");
  const [saved, setSaved] = useState(false);

  const toggle = (key: "appliances" | "basic_equipment", id: string) => {
    const next: KitchenPrefs = {
      ...prefs,
      [key]: prefs[key].includes(id)
        ? prefs[key].filter((x) => x !== id)
        : [...prefs[key], id],
    };
    setPrefs(next);
    savePrefs(next);
    setSaved(true);
    void track("kitchen_preference_updated", {
      [key]: next[key].length,
    });
  };

  const setCookingTime = (id: string | null) => {
    const next: KitchenPrefs = { ...prefs, cooking_time_preference: id };
    setPrefs(next);
    savePrefs(next);
    setSaved(true);
  };

  const addCustom = (target: "appliances" | "basic_equipment") => {
    const name = customName.trim();
    if (!name) return;
    const id = `custom:${name.toLowerCase().slice(0, 50)}`;
    if (prefs[target].includes(id)) {
      setCustomName("");
      return;
    }
    const next: KitchenPrefs = { ...prefs, [target]: [...prefs[target], id] };
    setPrefs(next);
    savePrefs(next);
    setCustomName("");
    setSaved(true);
  };

  const customAppliances = prefs.appliances.filter((a) => a.startsWith("custom:"));
  const customEquipment = prefs.basic_equipment.filter((e) => e.startsWith("custom:"));
  const selectedCount = prefs.appliances.length + prefs.basic_equipment.length;

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-start gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground">
          <UserRound className="size-6" strokeWidth={2} />
        </span>
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">My Cooking Profile</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tell DapurAI what&apos;s in your kitchen — equipment and time — and
            recipes adapt to what you actually own.
          </p>
          {selectedCount > 0 && (
            <Badge variant="secondary" className="mt-2">
              {selectedCount} item{selectedCount === 1 ? "" : "s"} in your kitchen
            </Badge>
          )}
        </div>
      </div>

      <AnimatePresence>
        {saved && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-2 rounded-lg bg-primary/10 px-3 py-2 text-sm text-primary"
          >
            <Check className="size-4" />
            Saved — recipes will use this setup.
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cooking time preference */}
      <section>
        <div className="mb-3 flex items-center gap-2">
          <Timer className="size-4 text-primary" strokeWidth={2} />
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            How much time do you usually have?
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {COOKING_TIME_PREFERENCES.map((c) => {
            const active = prefs.cooking_time_preference === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCookingTime(active ? null : c.id)}
                aria-pressed={active}
                className={`rounded-xl border px-4 py-3 text-sm font-medium transition-all ${
                  active
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-foreground hover:border-primary/40"
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Prep + cooking total. Your preference is preselected in recipe discovery.
        </p>
      </section>

      {/* Appliances */}
      <section>
        <div className="mb-3 flex items-center gap-2">
          <Sparkles className="size-4 text-primary" strokeWidth={2} />
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Appliances you own
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {APPLIANCES.map((a) => {
            const active = prefs.appliances.includes(a.id);
            const Icon = APPLIANCE_ICONS[a.id] ?? Cable;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => toggle("appliances", a.id)}
                aria-pressed={active}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-3 text-left text-sm font-medium transition-all ${
                  active
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-foreground hover:border-primary/40"
                }`}
              >
                <Icon className="size-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{a.label}</span>
                {active && <Check className="size-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* Basic equipment */}
      <section>
        <div className="mb-3 flex items-center gap-2">
          <ForkKnife className="size-4 text-primary" strokeWidth={2} />
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Basic kitchen equipment
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {BASIC_EQUIPMENT.map((b) => {
            const active = prefs.basic_equipment.includes(b.id);
            const Icon = EQUIPMENT_ICONS[b.id] ?? Cable;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => toggle("basic_equipment", b.id)}
                aria-pressed={active}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-3 text-left text-sm font-medium transition-all ${
                  active
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-foreground hover:border-primary/40"
                }`}
              >
                <Icon className="size-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{b.label}</span>
                {active && <Check className="size-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* Custom items */}
      <section>
        <div className="mb-3 flex items-center gap-2">
          <Plus className="size-4 text-primary" strokeWidth={2} />
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Add your own
          </h2>
        </div>
        <Card>
          <CardContent className="flex flex-col gap-3 pt-4">
            <p className="text-xs text-muted-foreground">
              Own something that&apos;s not listed? Add it — recipes will consider it.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addCustom("appliances")}
                placeholder="e.g. Cast iron pan, Thermomix, Clay pot…"
                className="flex-1"
              />
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!customName.trim()}
                  onClick={() => addCustom("appliances")}
                >
                  Add appliance
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!customName.trim()}
                  onClick={() => addCustom("basic_equipment")}
                >
                  Add equipment
                </Button>
              </div>
            </div>
            {(customAppliances.length > 0 || customEquipment.length > 0) && (
              <div className="flex flex-wrap gap-1.5">
                {[...customAppliances, ...customEquipment].map((id) => (
                  <Badge key={id} variant="secondary" className="gap-1">
                    {id.replace(/^custom:/, "")}
                    <button
                      type="button"
                      onClick={() => {
                        const inAppliances = prefs.appliances.includes(id);
                        toggle(
                          inAppliances ? "appliances" : "basic_equipment",
                          id
                        );
                      }}
                      aria-label={`Remove ${id.replace(/^custom:/, "")}`}
                      className="ml-0.5 text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* What this affects */}
      <Card size="sm">
        <CardHeader>
          <CardDescription>How this is used</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Your equipment and time preference feed recipe generation: recipes
          needing an oven won&apos;t appear if you don&apos;t own one (unless a
          practical alternative exists, which the recipe will explain), and
          suggested dishes fit the time you actually have.
        </CardContent>
      </Card>
    </div>
  );
}
