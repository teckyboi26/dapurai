"use client";

import Link from "next/link";
import { Carousel } from "@/components/motion/carousel";
import { Clock3, MapPin, Refrigerator, Timer, UtensilsCrossed } from "lucide-react";

/**
 * Use What's Expiring First — horizontal carousel of ingredients with
 * real expiry data (from the user's inventory). No invented dates:
 * ingredients without expiry_date never appear here.
 *
 * Each slide: food photograph (deterministic per ingredient), name,
 * expiry countdown, storage location, and a suggested-use action that
 * deep-links to recipe discovery.
 */

/** Deterministic stock photo per ingredient name (varied, stable). */
const FOOD_PHOTO_POOL: Record<string, string> = {
  // vegetables
  spinach: "photo-1576045057995-568f588f82fb",
  kangkung: "photo-1546069901-ba9599a7e63c",
  tomato: "photo-1546094096-0df4bcaaa337",
  tomatoes: "photo-1546094096-0df4bcaaa337",
  onion: "photo-1518977676601-b53f82aba655",
  onions: "photo-1518977676601-b53f82aba655",
  garlic: "photo-1519017758400-9b2c8e0b3f0e",
  mushroom: "photo-1506976785307-8732e854ad03",
  mushrooms: "photo-1506976785307-8732e854ad03",
  carrot: "photo-1445282768818-728615cc910a",
  carrots: "photo-1445282768818-728615cc910a",
  broccoli: "photo-1459411552884-841db9b3cc2a",
  lettuce: "photo-1622205313162-be1d1cfdabeb",
  cabbage: "photo-1518477500115-1ed2a9211ddd",
  potato: "photo-1518977594822-6fe2e17ad9e0",
  potatoes: "photo-1518977594822-6fe2e17ad9e0",
  // proteins
  egg: "photo-1587486913049-53fc88980cfc",
  eggs: "photo-1587486913049-53fc88980cfc",
  chicken: "photo-1604503468503-a8da12e195c8",
  fish: "photo-1519708227418-c8fd9a32b7a2",
  prawn: "photo-1565680018434-b513d5e5fd47",
  shrimp: "photo-1565680018434-b513d5e5fd47",
  beef: "photo-1607623814075-e51df1bdc82f",
  // dairy
  milk: "photo-1563636619-e9143da7973b",
  butter: "photo-1589985270834-e9b9b8a3e0e9",
  cheese: "photo-1486297678162-eb2a19b0a32d",
  yoghurt: "photo-1571212515416-fca988684e60",
  // fruit
  apple: "photo-1560806887-1e4cd0b6cbd6",
  banana: "photo-1571771894821-ce9416d55655",
  oranges: "photo-1547514701-42782101795e",
  lime: "photo-1582195565531-fd174c9c46b5",
  lemon: "photo-1563636619-e9143da7973b",
  // default
  default: "photo-1540420773420-3366772f4999",
};

function foodPhoto(name: string, w = 400, h = 300): string {
  const key = name.trim().toLowerCase().replace(/\s+/g, "");
  const match = Object.keys(FOOD_PHOTO_POOL).find((k) => key.includes(k));
  const id = match ? FOOD_PHOTO_POOL[match] : FOOD_PHOTO_POOL.default;
  return `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&h=${h}&q=70`;
}

export interface ExpiringIngredient {
  id: string;
  name: string;
  expiry_date: string; // ISO yyyy-mm-dd
  storage_location?: string;
}

function daysUntil(iso: string): number {
  const now = new Date();
  const expiry = new Date(iso + "T23:59:59");
  return Math.ceil((expiry.getTime() - now.getTime()) / 86_400_000);
}

function expiryLabel(days: number): { text: string; urgency: "now" | "soon" | "ok" } {
  if (days < 0) return { text: "Expired", urgency: "now" };
  if (days === 0) return { text: "Use today", urgency: "now" };
  if (days <= 2) return { text: `Expiring in ${days} day${days > 1 ? "s" : ""}`, urgency: "soon" };
  if (days <= 5) return { text: `Use within ${days} days`, urgency: "ok" };
  return { text: `${days} days left`, urgency: "ok" };
}

/** Simple, honest storage icon. */
function StorageIcon({ location }: { location?: string }) {
  if (location === "freezer") return <Refrigerator className="size-3.5" />;
  return <MapPin className="size-3.5" />;
}

export function ExpiringCarousel({ ingredients }: { ingredients: ExpiringIngredient[] }) {
  // Only real expiry data, soonest first, capped at 6 slides.
  const sorted = ingredients
    .filter((i) => i.expiry_date)
    .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date))
    .slice(0, 6);

  if (sorted.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
        Nothing is near expiry. Add expiry dates to your ingredients and
        they&apos;ll appear here with ideas to use them up.
      </div>
    );
  }

  return (
    <Carousel ariaLabel="Ingredients expiring soon" itemClassName="w-56 sm:w-64">
      {sorted.map((item) => {
        const days = daysUntil(item.expiry_date);
        const { text, urgency } = expiryLabel(days);
        return (
          <article
            key={item.id}
            className="overflow-hidden rounded-xl border bg-card"
          >
            <div className="relative aspect-[4/3]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={foodPhoto(item.name)}
                alt={item.name}
                className="h-full w-full object-cover"
                loading="lazy"
              />
              <span
                className={`absolute left-2 top-2 flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.65rem] font-semibold backdrop-blur-sm ${
                  urgency === "now"
                    ? "bg-destructive/90 text-white"
                    : urgency === "soon"
                      ? "bg-primary/90 text-primary-foreground"
                      : "bg-black/60 text-white"
                }`}
              >
                {urgency === "now" ? <Timer className="size-3" /> : <Clock3 className="size-3" />}
                {text}
              </span>
            </div>
            <div className="flex flex-col gap-1.5 p-3">
              <p className="font-medium capitalize">{item.name}</p>
              {item.storage_location && (
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <StorageIcon location={item.storage_location} />
                  <span className="capitalize">{item.storage_location}</span>
                </p>
              )}
              <Link
                href="/recipes"
                className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
              >
                <UtensilsCrossed className="size-3.5" />
                Find a recipe to use it up
              </Link>
            </div>
          </article>
        );
      })}
    </Carousel>
  );
}
