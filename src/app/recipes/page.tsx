import type { Metadata } from "next";
import Link from "next/link";
import { Camera, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Discover Recipes",
  description: "AI meal recommendations from your ingredients",
};

export default function RecipesPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Discover Recipes
        </h1>
        <p className="text-sm text-muted-foreground">
          Meal ideas generated from the ingredients in your kitchen.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UtensilsCrossed className="size-5 text-primary" />
            No recommendations yet
          </CardTitle>
          <CardDescription>
            Scan or add your ingredients first — then DapurAI will suggest
            Malaysian dishes matched to what you have, your budget and time.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button render={<Link href="/kitchen/scanner" />}>
            <Camera className="size-4" data-icon="inline-start" />
            Scan My Kitchen
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
