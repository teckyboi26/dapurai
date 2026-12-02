import Link from "next/link";
import { ArrowRight, Camera, Leaf, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CUISINE_OPTIONS, APP_NAME } from "@/constants";
import { heroImage, cuisineImage, foodTextureImage } from "@/lib/cuisine-images";
import { Reveal } from "@/components/motion/reveal";
import { Carousel } from "@/components/motion/carousel";

export default function Home() {
  return (
    <div className="flex flex-col gap-16">
      {/* ------------------------------------------------ hero: editorial split */}
      <section className="grid items-center gap-8 pt-8 lg:grid-cols-2 lg:gap-14">
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-2 text-sm font-medium text-primary">
            <Sparkles className="size-4" />
            AI kitchen assistant for Malaysian homes
          </div>
          <h1 className="text-4xl font-semibold leading-[1.05] tracking-tight text-balance sm:text-5xl lg:text-6xl">
            Your kitchen has more possibilities than you think.
          </h1>
          <p className="max-w-md text-lg leading-relaxed text-muted-foreground">
            Discover delicious meals using ingredients you already have.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              size="lg"
              className="h-12 px-6 text-base font-semibold"
              render={<Link href="/kitchen/scanner" />}
            >
              <Camera className="size-5" data-icon="inline-start" />
              Scan My Kitchen
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-12 px-6 text-base"
              render={<Link href="/recipes" />}
            >
              Explore Recipes
              <ArrowRight className="size-5" data-icon="inline-end" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Photograph your fridge or pantry — AI identifies fresh and packaged food,
            reads labels, and suggests what to cook tonight.
          </p>
        </div>
        <div className="relative">
          <div className="overflow-hidden rounded-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={heroImage()}
              alt="Home cooking with fresh ingredients"
              className="aspect-[4/5] w-full object-cover sm:aspect-[4/3] lg:aspect-[4/5]"
            />
          </div>
          <div className="absolute -bottom-5 left-4 right-4 rounded-xl border bg-card/95 p-4 shadow-sm backdrop-blur sm:left-8 sm:right-8">
            <div className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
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

      {/* ------------------------------------------------ how it works */}
      <Reveal>
        <section className="pt-6">
          <h2 className="mb-5 text-2xl font-semibold tracking-tight">How {APP_NAME} works</h2>
          <ol className="grid gap-4 sm:grid-cols-3">
          {[
            {
              title: "Snap your kitchen",
              text: "Multiple photos of the fridge, freezer, pantry or counter. Packaged food counts — labels are read.",
            },
            {
              title: "Confirm the inventory",
              text: "Review what the AI recognised, fix anything wrong, add expiry dates and storage.",
            },
            {
              title: "Pick a cuisine, cook tonight",
              text: "Chinese, Malay, Indian, Iban, Western, Italian — recipes adapted to what you actually have.",
            },
          ].map((step, i) => (
            <li key={step.title} className="rounded-xl border bg-card p-5">
              <p className="text-xs font-semibold tracking-widest text-primary">
                STEP {i + 1}
              </p>
              <p className="mt-2 font-medium">{step.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {step.text}
              </p>
            </li>
          ))}
          </ol>
        </section>
      </Reveal>

      {/* ------------------------------------------------ cuisine discovery */}
      <Reveal>
        <section>
          <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Cuisines to explore</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              The same ingredients, six culinary traditions.
            </p>
          </div>
          <Button variant="ghost" size="sm" render={<Link href="/recipes" />}>
            View all
            <ArrowRight className="size-4" data-icon="inline-end" />
          </Button>
        </div>
        {/* Scroll-snap carousel: swipe on mobile, arrows + drag on desktop */}
        <Carousel ariaLabel="Cuisine explorer" itemClassName="w-36 sm:w-44">
          {CUISINE_OPTIONS.filter((c) => !["random", "surprise", "all"].includes(c.id)).map((c) => (
            <Link
              key={c.id}
              href="/recipes"
              className="group relative block overflow-hidden rounded-xl"
              aria-label={`Explore ${c.label} recipes`}
            >
              <div className="relative aspect-[3/4] sm:aspect-[3/4]">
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

      {/* ------------------------------------------------ waste reduction */}
      <Reveal>
        <section className="grid gap-4 sm:grid-cols-2">
        <Card className="overflow-hidden">
          <div className="relative aspect-[16/9]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={foodTextureImage(640, 360)}
              alt="Fresh vegetables"
              className="h-full w-full object-cover"
              loading="lazy"
            />
          </div>
          <CardHeader>
            <CardDescription>Food waste</CardDescription>
            <CardTitle className="text-lg">Use what&apos;s expiring first</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Add expiry dates and {APP_NAME} prioritises recipes that use what needs
            eating soon.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Budget mode</CardDescription>
            <CardTitle className="text-lg">Cook within RM10</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm text-muted-foreground">
            Set a budget and recipes are ranked by the cost of only the missing
            ingredients — honest estimates, no invented prices.
            <div className="mt-2 flex flex-wrap gap-1.5">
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
        </section>
      </Reveal>
    </div>
  );
}
