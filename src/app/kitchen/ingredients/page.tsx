"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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
  type IngredientCategory,
} from "@/constants";

interface InventoryItem {
  id: string;
  name: string;
  category: string;
  quantity_estimate: string;
  confidence: number;
  notes: string;
  unit: string;
  storage_location: StorageLocation;
  expiry_date: string | null;
}

const SCAN_KEY = "dapurai:scan-results";
const INVENTORY_KEY = "dapurai:inventory";

export default function IngredientsPage() {
  const router = useRouter();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [adding, setAdding] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load scan results or saved inventory on mount.
  useEffect(() => {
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
          }[];
        };
        const scanItems: InventoryItem[] = scan.ingredients.map((ing) => ({
          id: crypto.randomUUID(),
          name: ing.name,
          category: ing.category,
          quantity_estimate: ing.quantity_estimate,
          confidence: ing.confidence,
          notes: ing.notes ?? "",
          unit: "",
          storage_location: "refrigerator" as StorageLocation,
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

    setItems(loadedItems);
    setLoaded(true);
  }, []);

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

  if (!loaded) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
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
              render={<a href="/kitchen/scanner" />}
              variant="outline"
            >
              Go to scanner
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-3 rounded-lg border p-3"
              >
                <Check className="size-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium capitalize">{item.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.category} · {item.quantity_estimate || "—"}
                    {item.notes ? ` · ${item.notes}` : ""}
                  </p>
                </div>
                {item.confidence < 0.5 && (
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
              </li>
            ))}
          </ul>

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
                Generating recipes…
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

  const submit = () => {
    if (!name.trim()) return;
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
    setName("");
    setQuantity("");
    setExpiry("");
    setOpen(false);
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
          <Button onClick={submit} disabled={!name.trim()}>
            Add ingredient
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

async function track(eventType: string, data: Record<string, unknown>) {
  const sessionId = getSessionId();
  try {
    await fetch("/api/usage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_type: eventType,
        session_id: sessionId,
        event_data: data,
      }),
    });
  } catch {
    // ignored
  }
}

function getSessionId(): string {
  const KEY = "dapurai:session-id";
  let id = sessionStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(KEY, id);
  }
  return id;
}
