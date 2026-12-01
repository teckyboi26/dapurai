import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/layout/app-shell";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "DapurAI — Cook what's already there",
    template: "%s | DapurAI",
  },
  description:
    "Snap your kitchen, let AI see your ingredients, and get Malaysian recipes you can cook tonight. Don't buy more. Cook what's already there.",
  applicationName: "DapurAI",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1a3a2a" },
    { media: "(prefers-color-scheme: dark)", color: "#12201a" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* AppShell reads usePathname() (runtime-only) for active nav
            state — the Suspense boundary lets the static shell stream
            while the nav state resolves in the browser. */}
        <Suspense fallback={null}>
          <AppShell>{children}</AppShell>
        </Suspense>
      </body>
    </html>
  );
}
