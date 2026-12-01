import Link from "next/link";
import { Camera, Refrigerator, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_TAGLINE } from "@/constants";

export default function Home() {
  return (
    <div className="flex flex-col gap-10">
      {/* Hero — editorial layout, no gradient slab */}
      <section className="flex flex-col gap-6 pt-4">
        <div className="flex items-center gap-2 text-sm font-medium text-primary">
          <Sparkles className="size-4" />
          AI kitchen assistant for Malaysian homes
        </div>
        <h1 className="max-w-xl text-4xl font-semibold leading-[1.1] tracking-tight text-balance sm:text-5xl">
          What&apos;s cooking in&nbsp;your&nbsp;kitchen tonight?
        </h1>
        <p className="max-w-md text-base leading-relaxed text-muted-foreground">
          {APP_TAGLINE} Snap your fridge, cabinet or counter — AI spots the
          ingredients and suggests Malaysian dishes you can cook right now.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            size="lg"
            className="h-12 text-base font-semibold"
            render={<Link href="/kitchen/scanner" />}
          >
            <Camera className="size-5" data-icon="inline-start" />
            Scan My Kitchen
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="h-12 text-base"
            render={<Link href="/kitchen/ingredients" />}
          >
            <Refrigerator className="size-5" data-icon="inline-start" />
            Enter ingredients manually
          </Button>
        </div>
      </section>

      {/* Value trio — quiet cards, strong hierarchy */}
      <section className="grid gap-4 sm:grid-cols-3">
        <Card size="sm">
          <CardHeader>
            <CardDescription>What you have</CardDescription>
            <CardTitle className="text-lg">Your kitchen, in photos</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Multiple photos of the fridge, freezer, pantry or counter —
            packaged food counts too. Labels are read.
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>What it costs</CardDescription>
            <CardTitle className="text-lg">Cook what&apos;s already there</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Recipe ideas ranked by ingredient match — the best ones need
            nothing extra from the shop.
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>What it takes</CardDescription>
            <CardTitle className="text-lg">Honest time &amp; effort</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Real prep and cooking times, difficulty, and an estimated cost
            in RM for anything missing.
          </CardContent>
        </Card>
      </section>

      {/* How it works — numbered steps, no icon chips */}
      <section>
        <h2 className="mb-4 text-lg font-semibold tracking-tight">How it works</h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {[
            {
              title: "Snap",
              text: "Photograph your fridge, cabinet or counter. Multiple photos, remove or replace any of them freely.",
            },
            {
              title: "Confirm",
              text: "Review what the AI recognised — including items identified from product labels — and fix anything wrong.",
            },
            {
              title: "Cook",
              text: "Get Malaysian recipe ideas ranked by what you have, then follow step-by-step cooking mode.",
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
    </div>
  );
}
