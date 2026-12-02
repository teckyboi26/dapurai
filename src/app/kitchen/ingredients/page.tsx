"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  INGREDIENT_CATEGORIES,
  STORAGE_LOCATIONS,
  type StorageLocation,
} from "@/constants";
import { track } from "@/lib/client/session";
import { useHydrated } from "@/lib/client/use-hydrated";
import { ActionButton } from "@/components/motion/action-button";

interface InventoryItem {
  id: string;
  name: string;
  category: string;
  quantity_estimate: string;
  confidence: number;
  notes: string;
  identification_status?: string;
  product_label?: string | null;
  brand?: string | null;
  unit: string;
  storage_location: StorageLocation;
  expiry_date: string | null;
}

const SCAN_KEY = "dapurai:scan-results";
const INVENTORY_KEY = "dapurai:inventory";

function loadInitialItems(): InventoryItem[] {
  if (typeof window === 'undefined') return [];
  const scanRaw = sessionStorage.getItem(SCAN_KEY);
  const savedRaw = localStorage.getItem(INVENTORY_KEY);
  let loadedItems: InventoryItem[] = [];

  if (savedRaw) {
    try {
      loadedItems = (JSON.parse(savedRaw) as InventoryItem[]).map((i) => ({
        ...i,
        is_confirmed: false,
      }));
    } catch {
      // corrupt storage — fall through
    }
  }

  if (scanRaw) {
    try {
      const scan = JSON.parse(scanRaw) as {
        ingredients: {
          name: string;
          category: string;
          quantity_estimate: string;
          confidence: number;
          notes: string;
          identification_status?: string;
          product_label?: string | null;
          brand?: string | null;
        }[];
      };
      const scanItems: InventoryItem[] = scan.ingredients.map((ing) => ({
        id: crypto.randomUUID(),
        name: ing.name,
        category: ing.category,
        quantity_estimate: ing.quantity_estimate,
        confidence: ing.confidence,
        notes: ing.notes ?? '',
        identification_status: ing.identification_status ?? 'identified',
        product_label: ing.product_label ?? null,
        brand: ing.brand ?? null,
        unit: '',
        storage_location: 'refrigerator' as StorageLocation,
        expiry_date: null,
      }));
      // Merge: scan results replace saved items with the same name.
      const byName = new Map(
        loadedItems.map((i) => [i.name.toLowerCase(), i])
      );
      for (const item of scanItems) {
        byName.set(item.name.toLowerCase(), item);
      }
      loadedItems = Array.from(byName.values());
    } catch {
      // ignore corrupt scan payload
    }
    sessionStorage.removeItem(SCAN_KEY);
  }

  return loadedItems;
}

/** Group items by category, preserving first-appearance order. */
function groupByCategory(items: InventoryItem[]): Record<string, InventoryItem[]> {
  const groups: Record<string, InventoryItem[]> = {};
  for (const item of items) {
    const key = item.category || "Other";
    (groups[key] ??= []).push(item);
  }
  return groups;
}

export default function IngredientsPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  // SSR-consistent empty list during hydration; real items after mount.
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load storage-backed items once, after hydration completes.
  // One-time storage load after hydration — the standard pattern for
  // localStorage-backed state (server renders the default first).
   
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time post-hydration storage load
    if (hydrated) setItems(loadInitialItems());
  }, [hydrated]);

  const persist = (next: InventoryItem[]) => {
    setItems(next);
    localStorage.setItem(INVENTORY_KEY, JSON.stringify(next));
  };

  const removeItem = (id: string) => {
    persist(items.filter((i) => i.id !== id));
    void track("ingredient_removed", { count: 1 });
  };

  const confirmAndGenerate = async () => {
    if (items.length === 0) return;
    setConfirming(true);
    setError(null);
    void track("ingredients_confirmed", { count: items.length });
    try {
      const res = await fetch("/api/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ingredients: items.map((i) => ({
            name: i.name,
            category: i.category,
            quantity: i.quantity_estimate,
          })),
          servings: 2,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not generate recipes.");
      void track("recipes_generated", { count: data.recipes?.length ?? 0 });
      sessionStorage.setItem(
        "dapurai:recipes",
        JSON.stringify({ recipes: data.recipes, summary: data.summary ?? "" })
      );
      router.push("/recipes");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate recipes.");
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Confirm Ingredients
          </h1>
          <p className="text-sm text-muted-foreground">
            Fix anything the AI got wrong, then get meal ideas.
          </p>
        </div>
        <AddIngredientDialog onAdd={(item) => persist([...items, item])} />
      </div>

      {items.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Nothing to confirm yet</CardTitle>
            <CardDescription>
              Scan your kitchen first, or add ingredients by hand.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              render={<Link href="/kitchen/scanner" />}
              variant="outline"
              nativeButton={false}
            >
              Go to scanner
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Organised by category — a beautifully sorted digital kitchen. */}
          {Object.entries(groupByCategory(items)).map(([category, catItems]) => (
            <section key={category} className="animate-rise">
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {category} <span className="font-normal">({catItems.length})</span>
              </h2>
              <ul className="flex flex-col divide-y rounded-xl border bg-card">
                <AnimatePresence initial={false}>
                {catItems.map((item) => (
                  <motion.li
                    key={item.id}
                    layout
                    initial={{ opacity: 0, height: 0, x: -12 }}
                    animate={{ opacity: 1, height: "auto", x: 0 }}
                    exit={{ opacity: 0, height: 0, x: 12, transition: { duration: 0.18 } }}
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="flex items-center gap-3 overflow-hidden px-3 py-2"
                  >
                    <Check className="size-4 shrink-0 text-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium capitalize">{item.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {item.quantity_estimate || "—"}
                        {item.brand ? ` · ${item.brand}` : ""}
                        {item.notes ? ` · ${item.notes}` : ""}
                      </p>
                    </div>
                    {item.identification_status === "possible" && (
                      <Badge variant="outline">possible — confirm</Badge>
                    )}
                    {item.identification_status === "uncertain" && (
                      <Badge variant="outline">uncertain</Badge>
                    )}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => removeItem(item.id)}
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </motion.li>
                ))}
                </AnimatePresence>
              </ul>
            </section>
          ))}

          {error && (
            <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          )}

          <Button
            size="lg"
            className="h-12 text-base"
            disabled={confirming}
            onClick={confirmAndGenerate}
          >
            {confirming ? (
              <>
                <Loader2 className="size-5 animate-spin" data-icon="inline-start" />
                Generating recipesâ€¦
              </>
            ) : (
              <>
                <Check className="size-5" data-icon="inline-start" />
                Confirm &amp; get recipe ideas ({items.length})
              </>
            )}
          </Button>
        </>
      )}
    </div>
  );
}

function AddIngredientDialog({
  onAdd,
}: {
  onAdd: (item: InventoryItem) => void;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>("Vegetable");
  const [quantity, setQuantity] = useState("");
  const [storage, setStorage] = useState<string>("refrigerator");
  const [expiry, setExpiry] = useState("");
  const [open, setOpen] = useState(false);

  const submit = async () => {
    if (!name.trim()) return;
    // Persist first — if anything throws, the form keeps its values.
    onAdd({
      id: crypto.randomUUID(),
      name: name.trim(),
      category,
      quantity_estimate: quantity.trim() || "1",
      confidence: 1,
      notes: "",
      unit: "",
      storage_location: storage as StorageLocation,
      expiry_date: expiry || null,
    });
    void track("ingredient_added", { name: name.trim() });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        <Plus className="size-4" data-icon="inline-start" />
        Add
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add ingredient</DialogTitle>
          <DialogDescription>
            Add something the scan missed.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="grid gap-2">
            <Label htmlFor="ing-name">Name</Label>
            <Input
              id="ing-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Kangkung"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>Category</Label>
              <Select
                value={category}
                onValueChange={(v) => setCategory(v ?? "Other")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {INGREDIENT_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Stored in</Label>
              <Select
                value={storage}
                onValueChange={(v) => setStorage(v ?? "refrigerator")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STORAGE_LOCATIONS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="ing-qty">Quantity</Label>
              <Input
                id="ing-qty"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="e.g. 1 bunch"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ing-expiry">Expiry (optional)</Label>
              <Input
                id="ing-expiry"
                type="date"
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <ActionButton
            onAction={async () => {
              await submit();
              // Brief success flash, then close + reset.
              setName("");
              setQuantity("");
              setExpiry("");
              setTimeout(() => setOpen(false), 550);
            }}
            successLabel="Added!"
            loadingLabel="Adding…"
            disabled={!name.trim()}
          >
            Add ingredient
          </ActionButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Session + tracking helpers live in @/lib/client/session.
