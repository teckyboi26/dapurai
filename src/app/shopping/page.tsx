"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Plus, ShoppingCart, Trash2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { COST_DISCLAIMER } from "@/constants";
import { track } from "@/lib/client/session";
import { useHydrated } from "@/lib/client/use-hydrated";

const SHOPPING_KEY = "dapurai:shopping-list";

interface ShoppingItem {
  id: string;
  name: string;
  quantity: string;
  estimated_price_rm: number | null;
  is_purchased: boolean;
}

export default function ShoppingPage() {
  const hydrated = useHydrated();
  const [items, setItems] = useState<ShoppingItem[]>([]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time post-hydration storage load
      setItems(JSON.parse(localStorage.getItem(SHOPPING_KEY) ?? "[]") as ShoppingItem[]);
    } catch {
      // corrupt storage
    }
  }, [hydrated]);
  const [newName, setNewName] = useState("");

  const persist = (next: ShoppingItem[]) => {
    setItems(next);
    localStorage.setItem(SHOPPING_KEY, JSON.stringify(next));
  };

  const togglePurchased = (item: ShoppingItem) => {
    if (!item.is_purchased) {
      void track("shopping_item_purchased", { name: item.name });
    }
    persist(
      items.map((i) =>
        i.id === item.id ? { ...i, is_purchased: !i.is_purchased } : i
      )
    );
  };

  const removeItem = (item: ShoppingItem) => {
    void track("shopping_item_removed", { name: item.name });
    persist(items.filter((i) => i.id !== item.id));
  };

  const addItem = () => {
    const name = newName.trim();
    if (!name) return;
    persist([
      ...items,
      {
        id: crypto.randomUUID(),
        name,
        quantity: "",
        estimated_price_rm: null,
        is_purchased: false,
      },
    ]);
    void track("shopping_item_added", { name, manual: true });
    setNewName("");
  };

  const remaining = items.filter((i) => !i.is_purchased);
  const estimatedTotal = remaining.reduce(
    (sum, i) => sum + (i.estimated_price_rm ?? 0),
    0
  );
  const hasPrices = remaining.some((i) => i.estimated_price_rm !== null);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Shopping List</h1>
        <p className="text-sm text-muted-foreground">
          Only buy what your recipes actually need.
        </p>
      </div>

      {/* Add item */}
      <div className="flex gap-2">
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") addItem();
          }}
          placeholder="Add an item…"
        />
        <Button onClick={addItem} disabled={!newName.trim()}>
          <Plus className="size-4" data-icon="inline-start" />
          Add
        </Button>
      </div>

      {items.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShoppingCart className="size-5 text-primary" />
              Your list is empty
            </CardTitle>
            <CardDescription>
              When you pick a recipe, its missing ingredients land here — with
              an estimated cost — so you only buy what you need.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>
              {remaining.length} item{remaining.length === 1 ? "" : "s"} to buy
              {hasPrices && (
                <Badge variant="secondary" className="ml-2">
                  <Wallet className="size-3" />
                  ~RM{estimatedTotal.toFixed(2)}
                </Badge>
              )}
            </CardTitle>
            {hasPrices && (
              <CardDescription>{COST_DISCLAIMER}</CardDescription>
            )}
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-1">
              <AnimatePresence initial={false}>
              {items.map((item) => (
                <motion.li
                  key={item.id}
                  layout
                  initial={{ opacity: 0, height: 0, x: -10 }}
                  animate={{ opacity: 1, height: "auto", x: 0 }}
                  exit={{ opacity: 0, height: 0, x: 24, transition: { duration: 0.18 } }}
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="flex items-center gap-3 overflow-hidden rounded-lg p-2.5 hover:bg-muted/50"
                >
                  <motion.button
                    type="button"
                    onClick={() => togglePurchased(item)}
                    whileTap={{ scale: 0.85 }}
                    animate={
                      item.is_purchased
                        ? { scale: [1, 1.25, 1], transition: { duration: 0.28 } }
                        : {}
                    }
                    className={`flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                      item.is_purchased
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input"
                    }`}
                    aria-label={`Mark ${item.name} as ${item.is_purchased ? "not bought" : "bought"}`}
                  >
                    <AnimatePresence>
                      {item.is_purchased && (
                        <motion.span
                          initial={{ scale: 0, rotate: -45, opacity: 0 }}
                          animate={{ scale: 1, rotate: 0, opacity: 1 }}
                          exit={{ scale: 0, opacity: 0 }}
                          transition={{ type: "spring", stiffness: 500, damping: 20 }}
                          className="flex"
                        >
                          <Check className="size-3.5" strokeWidth={3} />
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>
                  <div className="min-w-0 flex-1">
                    <motion.p
                      animate={
                        item.is_purchased
                          ? { opacity: 0.55, x: 4 }
                          : { opacity: 1, x: 0 }
                      }
                      transition={{ duration: 0.2 }}
                      className={`truncate text-sm font-medium capitalize ${
                        item.is_purchased ? "text-muted-foreground line-through" : ""
                      }`}
                    >
                      {item.name}
                    </motion.p>
                    {item.quantity && (
                      <p className="text-xs text-muted-foreground">
                        {item.quantity}
                        {item.estimated_price_rm !== null &&
                          ` · ~RM${item.estimated_price_rm.toFixed(2)}`}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => removeItem(item)}
                    aria-label={`Remove ${item.name}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </motion.li>
              ))}
              </AnimatePresence>
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
