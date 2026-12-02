"use client";

import { useEffect, useState } from "react";
import { useHydrated } from "@/lib/client/use-hydrated";
import {
  ExpiringCarousel,
  type ExpiringIngredient,
} from "@/components/home/expiring-carousel";

/**
 * Client wrapper: reads the inventory (localStorage) after hydration and
 * renders the Expiring First carousel with real data.
 */
export function ExpiringSection() {
  const hydrated = useHydrated();
  const [items, setItems] = useState<ExpiringIngredient[]>([]);

  // One-time storage load after hydration — the same pattern the other
  // localStorage-backed pages use.
  useEffect(() => {
    if (!hydrated) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time post-hydration storage load
    setItems(readInventoryExpiry());
  }, [hydrated]);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            Use what&apos;s expiring first
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Real expiry dates from your kitchen — cook these before they turn.
          </p>
        </div>
      </div>
      <ExpiringCarousel ingredients={items} />
    </section>
  );
}

function readInventoryExpiry(): ExpiringIngredient[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem("dapurai:inventory");
    if (!raw) return [];
    const inventory = JSON.parse(raw) as {
      id: string;
      name: string;
      expiry_date: string | null;
      storage_location?: string;
    }[];
    return inventory
      .filter((i) => i.expiry_date)
      .map((i) => ({
        id: i.id,
        name: i.name,
        expiry_date: i.expiry_date as string,
        storage_location: i.storage_location,
      }));
  } catch {
    return [];
  }
}
