"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, CookingPot, Home, Refrigerator, ShoppingCart, UtensilsCrossed } from "lucide-react";
import { cn } from "cn";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/kitchen", label: "My Kitchen", icon: Refrigerator },
  { href: "/recipes", label: "Discover", icon: UtensilsCrossed },
  { href: "/shopping", label: "Shopping", icon: ShoppingCart },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";

  return (
    <div className="flex min-h-svh flex-col">
      {/* Top bar */}
      <header
        className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75"
        style={{ viewTransitionName: "site-header" }}
      >
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <CookingPot className="size-5" />
            </span>
            <span className="text-lg tracking-tight">
              Dapur<span className="text-primary">AI</span>
            </span>
          </Link>
          <span className="ml-auto hidden text-xs text-muted-foreground sm:block">
            Don&apos;t buy more. Cook what&apos;s already there.
          </span>
          <Link
            href="/dashboard"
            className={cn(
              "ml-auto flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              isActive(pathname, "/dashboard") && "bg-muted text-foreground",
              "sm:ml-0"
            )}
            aria-label="Activity dashboard"
          >
            <BarChart3 className="size-4" />
            Activity
          </Link>
        </div>
      </header>

      {/* Desktop nav — with active states */}
      <nav className="sticky top-14 z-30 hidden border-b bg-background md:block">
        <div className="mx-auto flex max-w-5xl gap-1 px-4 py-2">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Page content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-24 md:pb-10">
        {children}
      </main>

      {/* Mobile bottom tab bar — always-visible labels + active tint */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-0.5 py-2 text-[0.7rem] font-medium transition-colors",
                  active
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <item.icon className="size-5" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
