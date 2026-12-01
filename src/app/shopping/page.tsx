import type { Metadata } from "next";
import { ShoppingCart } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Shopping List",
  description: "Missing ingredients for your chosen recipes",
};

export default function ShoppingPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Shopping List
        </h1>
        <p className="text-sm text-muted-foreground">
          Only buy what your recipes actually need.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShoppingCart className="size-5 text-primary" />
            Your list is empty
          </CardTitle>
          <CardDescription>
            When you pick a recipe, its missing ingredients land here — with an
            estimated cost — so you only buy what you need.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
