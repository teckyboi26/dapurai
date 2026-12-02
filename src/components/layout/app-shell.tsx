"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  CookingPot,
  House,
  ShoppingBasket,
  UserRound,
  UtensilsCrossed,
} from "lucide-react";
import { cn } from "cn";
import { ScanFab } from "@/components/layout/scan-fab";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: House },
  { href: "/kitchen", label: "My Kitchen", icon: CookingPot },
  { href: "/recipes", label: "Discover", icon: UtensilsCrossed },
  { href: "/shopping", label: "Shopping", icon: ShoppingBasket },
  { href: "/profile", label: "Profile", icon: UserRound },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";

  return (
    <div className="flex min-h-svh flex-col">
      {/* Top bar — deep aubergine, the 40% structural colour */}
      <header
        className="sticky top-0 z-40 border-b border-aubergine/15 bg-foreground text-background"
        style={{ viewTransitionName: "site-header" }}
      >
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <CookingPot className="size-5" strokeWidth={2} />
            </span>
            <span className="text-lg tracking-tight">
              Dapur<span className="text-primary">AI</span>
            </span>
          </Link>
          <span className="ml-auto hidden text-xs text-background/70 sm:block">
            Don&apos;t buy more. Cook what&apos;s already there.
          </span>
          <Link
            href="/profile"
            className="ml-auto flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-background/80 transition-colors hover:bg-background/10 hover:text-background sm:ml-0"
            aria-label="Profile"
          >
            <UserRound className="size-4" strokeWidth={2} />
            Profile
          </Link>
        </div>
      </header>

      {/* Desktop nav — aubergine text on cream, tomato active indicator */}
      <nav className="sticky top-14 z-30 hidden border-b bg-background md:block">
        <div className="mx-auto flex max-w-5xl gap-1 px-4 py-2">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "text-primary"
                    : "text-foreground/70 hover:bg-secondary hover:text-foreground"
                )}
              >
                <item.icon className="size-4" strokeWidth={2} />
                {item.label}
                {active && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-x-2 -bottom-[9px] h-0.5 rounded-full bg-primary"
                    transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
                  />
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Page content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-24 md:pb-10">
        {children}
      </main>

      {/* Expanding Scan FAB — signature action, everywhere except the
          scanner page itself (which would duplicate it). */}
      {pathname !== "/kitchen/scanner" && <ScanFab />}

      {/* Mobile bottom tab bar — 5 tabs, tomato selected state */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-0.5 py-2 text-[0.65rem] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <item.icon
                  className={cn("size-5 transition-transform", active && "scale-110")}
                  strokeWidth={active ? 2.2 : 2}
                />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
