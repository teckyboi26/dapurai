import type { Metadata } from "next";
import Link from "next/link";
import { Camera, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "My Kitchen",
  description: "Your ingredient inventory",
};

export default function KitchenPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My Kitchen</h1>
          <p className="text-sm text-muted-foreground">
            What&apos;s in your fridge, freezer, pantry and counter.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" render={<Link href="/kitchen/ingredients" />}>
            <Plus className="size-4" data-icon="inline-start" />
            Add
          </Button>
          <Button render={<Link href="/kitchen/scanner" />}>
            <Camera className="size-4" data-icon="inline-start" />
            Scan
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your kitchen is empty</CardTitle>
          <CardDescription>
            Scan your fridge with your phone camera, or add ingredients by
            hand. DapurAI turns whatever you have into meal ideas.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row">
          <Button className="flex-1" render={<Link href="/kitchen/scanner" />}>
            <Camera className="size-4" data-icon="inline-start" />
            Scan My Kitchen
          </Button>
          <Button
            variant="outline"
            className="flex-1"
            render={<Link href="/kitchen/ingredients" />}
          >
            <Plus className="size-4" data-icon="inline-start" />
            Add ingredient
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
