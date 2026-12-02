import Link from "next/link";
import { ArrowRight, Camera, Leaf, Sparkles, UserRound, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CUISINE_OPTIONS, APP_NAME } from "@/constants";
import { heroImage, cuisineImage } from "@/lib/cuisine-images";
import { Reveal } from "@/components/motion/reveal";
import { Carousel } from "@/components/motion/carousel";
import { ExpiringSection } from "@/components/home/expiring-section";

export default function Home() {
  return (
    <div className="flex flex-col gap-8">
      {/* ------------------------------------------------ hero: compact split */}
      <section className="grid items-center gap-6 pt-2 lg:grid-cols-2 lg:gap-10">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2 text-xs font-medium text-primary">
            <Sparkles className="size-3.5" />
            AI kitchen assistant for Malaysian homes
          </div>
          <h1 className="text-3xl font-semibold leading-[1.1] tracking-tight text-balance sm:text-4xl lg:text-[2.75rem]">
            Make something wonderful with what&apos;s already in your kitchen.
          </h1>
          <p className="max-w-md text-base leading-relaxed text-muted-foreground">
            Discover recipes, reduce food waste and make the most of every ingredient.
          </p>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Button
              size="lg"
              className="h-11 px-5 text-[0.95rem] font-semibold"
              render={<Link href="/kitchen/scanner" />}
            >
              <Camera className="size-4.5" data-icon="inline-start" />
              Scan My Kitchen
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-11 px-5 text-[0.95rem]"
              render={<Link href="/recipes" />}
            >
              Explore Recipes
              <ArrowRight className="size-4.5" data-icon="inline-end" />
            </Button>
          </div>
        </div>
        <div className="relative">
          <div className="overflow-hidden rounded-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={heroImage(960, 900)}
              alt="Home cooking with fresh ingredients"
              className="aspect-[4/3] w-full object-cover lg:aspect-[4/5]"
            />
          </div>
          <div className="absolute -bottom-4 left-4 right-4 rounded-xl border bg-card/95 p-3 shadow-sm backdrop-blur sm:left-6 sm:right-6">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Leaf className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">Don&apos;t buy more. Cook what&apos;s there.</p>
                <p className="truncate text-xs text-muted-foreground">
                  Recipes ranked by what you already have — less waste, less spending.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ quick access */}
      <section className="grid grid-cols-2 gap-3">
        <Link
          href="/kitchen/ingredients"
          className="group flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground">
            <UtensilsCrossed className="size-4.5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold">My Kitchen</p>
            <p className="truncate text-xs text-muted-foreground">Ingredients &amp; inventory</p>
          </div>
          <ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </Link>
        <Link
          href="/recipes"
          className="group flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground">
            <Sparkles className="size-4.5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold">Discover Recipes</p>
            <p className="truncate text-xs text-muted-foreground">Cuisines &amp; smart filters</p>
          </div>
          <ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </Link>
      </section>

      {/* ------------------------------------------------ use what's expiring first */}
      <Reveal>
        <ExpiringSection />
      </Reveal>

      {/* ------------------------------------------------ cuisine discovery */}
      <Reveal>
        <section>
          <div className="mb-3 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">Cuisines to explore</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                The same ingredients, six culinary traditions.
              </p>
            </div>
            <Button variant="ghost" size="sm" render={<Link href="/recipes" />}>
              View all
              <ArrowRight className="size-4" data-icon="inline-end" />
            </Button>
          </div>
          <Carousel ariaLabel="Cuisine explorer" itemClassName="w-36 sm:w-44">
            {CUISINE_OPTIONS.filter((c) => !["random", "surprise", "all"].includes(c.id)).map((c) => (
              <Link
                key={c.id}
                href="/recipes"
                className="group relative block overflow-hidden rounded-xl"
                aria-label={`Explore ${c.label} recipes`}
              >
                <div className="relative aspect-[3/4]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={cuisineImage(c.id, 320, 420)}
                    alt={c.label}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                  <p className="absolute inset-x-0 bottom-0 p-2.5 text-sm font-semibold text-white">
                    {c.label}
                  </p>
                </div>
              </Link>
            ))}
          </Carousel>
        </section>
      </Reveal>

      {/* ------------------------------------------------ how it works (compact) */}
      <Reveal>
        <section>
          <h2 className="mb-3 text-xl font-semibold tracking-tight">How {APP_NAME} works</h2>
          <ol className="grid gap-3 sm:grid-cols-3">
            {[
              {
                title: "Snap your kitchen",
                text: "Multiple photos — packaged food counts, labels are read.",
              },
              {
                title: "Confirm the inventory",
                text: "Fix anything wrong, add expiry dates and storage.",
              },
              {
                title: "Pick a cuisine, cook tonight",
                text: "Six traditions, adapted to what you actually have.",
              },
            ].map((step, i) => (
              <li key={step.title} className="rounded-xl border bg-card p-4">
                <p className="text-xs font-semibold tracking-widest text-primary">
                  STEP {i + 1}
                </p>
                <p className="mt-1.5 text-sm font-medium">{step.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {step.text}
                </p>
              </li>
            ))}
          </ol>
        </section>
      </Reveal>

      {/* ------------------------------------------------ budget + smart features */}
      <Reveal>
        <section className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription>Budget mode</CardDescription>
              <CardTitle className="text-lg">Cook within RM10</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Set a budget and recipes are ranked by the cost of only the missing
              ingredients — honest estimates, no invented prices.
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {["Under 30 min", "One-pot", "Vegetarian", "High-protein", "No-fry"].map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Equipment-aware</CardDescription>
              <CardTitle className="text-lg">Recipes that fit your kitchen</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Tell DapurAI which appliances you own — no oven recipes without an
              oven, practical alternatives explained when they exist, and cooking
              time respected honestly.
            </CardContent>
          </Card>
        </section>
      </Reveal>
    </div>
  );
}
