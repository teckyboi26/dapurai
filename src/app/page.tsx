import Link from "next/link";
import { ArrowRight, Camera, Clock3, Refrigerator, Timer, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_TAGLINE } from "@/constants";

export default function Home() {
  return (
    <div className="flex flex-col gap-6">
      {/* Hero / primary action */}
      <section className="rounded-2xl bg-gradient-to-br from-primary via-primary to-primary/80 p-6 text-primary-foreground sm:p-8">
        <h1 className="text-2xl font-semibold leading-tight sm:text-3xl">
          What&apos;s in your kitchen?
        </h1>
        <p className="mt-2 max-w-md text-sm opacity-90 sm:text-base">
          {APP_TAGLINE} Snap your fridge or pantry — AI spots the ingredients
          and suggests Malaysian dishes you can cook tonight.
        </p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <Button
            size="lg"
            className="h-12 bg-accent text-base font-semibold text-accent-foreground hover:bg-accent/90"
            render={<Link href="/kitchen/scanner" />}
          >
            <Camera className="size-5" data-icon="inline-start" />
            Scan My Kitchen
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="h-12 border-primary-foreground/30 bg-transparent text-base text-primary-foreground hover:bg-primary-foreground/10"
            render={<Link href="/kitchen" />}
          >
            <Refrigerator className="size-5" data-icon="inline-start" />
            Enter ingredients manually
          </Button>
        </div>
      </section>

      {/* Quick summary + shortcuts */}
      <section className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>My Kitchen</CardDescription>
            <CardTitle>0 ingredients</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Scan or add what you have — get meal ideas from it.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Lazy Cooking</CardDescription>
            <CardTitle>Too tired to cook?</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Pick your energy level — from bare minimum one-pot meals to
            adventurous dishes.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Expiring soon</CardDescription>
            <CardTitle>Nothing tracked yet</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Add expiry dates and DapurAI will prioritise what needs using up.
          </CardContent>
        </Card>
      </section>

      {/* How it works */}
      <section>
        <h2 className="mb-3 text-lg font-semibold">How it works</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: Camera,
              title: "1. Snap",
              text: "Photograph your fridge, pantry or counter. AI identifies what's there.",
            },
            {
              icon: UtensilsCrossed,
              title: "2. Discover",
              text: "Get recipe ideas ranked by what you already have, your budget and time.",
            },
            {
              icon: Timer,
              title: "3. Cook",
              text: "Follow step-by-step cooking mode with a shopping list for what's missing.",
            },
          ].map((step) => (
            <Card key={step.title} size="sm">
              <CardContent className="flex items-start gap-3 pt-2">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                  <step.icon className="size-4" />
                </span>
                <div>
                  <p className="font-medium">{step.title}</p>
                  <p className="text-sm text-muted-foreground">{step.text}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
