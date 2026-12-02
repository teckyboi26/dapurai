"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, DoorClosed, Refrigerator, Upload, X } from "lucide-react";
import { easings } from "@/lib/motion/tokens";

/**
 * Expanding Scan FAB — DapurAI's signature action button.
 *
 * Resting: a tomato camera button, floating above content (above the
 * mobile tab bar). Tap/click: spring-expands into three targeted actions
 * — Scan Fridge, Scan Cabinet, Upload Photos — each routing to the
 * scanner with a preselected mode. Closes on outside-click or Escape.
 *
 * The expansion is one fluid morph (same container, spring layout), so
 * it reads as the button growing options, not a popup appearing.
 */
export function ScanFab() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // Outside click + Escape to close.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="fixed bottom-20 right-4 z-40 md:bottom-6 md:right-8">
      {/* Expanded actions — slide up from the FAB with stagger */}
      <AnimatePresence>
        {open && (
          <motion.ul
            className="absolute bottom-16 right-0 flex flex-col items-end gap-2"
            initial="hidden"
            animate="visible"
            exit="hidden"
            variants={{
              hidden: { transition: { staggerChildren: 0.03, staggerDirection: -1 } },
              visible: { transition: { staggerChildren: 0.05 } },
            }}
            aria-label="Scan options"
          >
            {[
              {
                href: "/kitchen/scanner",
                icon: Refrigerator,
                label: "Scan Fridge",
              },
              {
                href: "/kitchen/scanner",
                icon: DoorClosed,
                label: "Scan Cabinet",
              },
              {
                href: "/kitchen/scanner?mode=upload",
                icon: Upload,
                label: "Upload Photos",
              },
            ].map((action) => (
              <motion.li
                key={action.label}
                variants={{
                  hidden: { opacity: 0, y: 10, scale: 0.9 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    scale: 1,
                    transition: easings.spring,
                  },
                }}
              >
                <Link
                  href={action.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-full border bg-card py-2 pl-4 pr-3 shadow-sm transition-colors hover:bg-secondary"
                >
                  <span className="text-sm font-medium">{action.label}</span>
                  <span className="flex size-7 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <action.icon className="size-4" />
                  </span>
                </Link>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>

      {/* The FAB itself — morphs between camera and close */}
      <motion.button
        type="button"
        aria-expanded={open}
        aria-label={open ? "Close scan options" : "Scan my kitchen"}
        onClick={() => setOpen((v) => !v)}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.92 }}
        transition={easings.spring}
        className="relative flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/25"
      >
        <AnimatePresence mode="wait" initial={false}>
          {!open ? (
            <motion.span
              key="camera"
              initial={{ rotate: -60, opacity: 0, scale: 0.6 }}
              animate={{ rotate: 0, opacity: 1, scale: 1 }}
              exit={{ rotate: 60, opacity: 0, scale: 0.6 }}
              transition={{ duration: 0.16 }}
            >
              <Camera className="size-6" strokeWidth={2} />
            </motion.span>
          ) : (
            <motion.span
              key="close"
              initial={{ rotate: 60, opacity: 0, scale: 0.6 }}
              animate={{ rotate: 0, opacity: 1, scale: 1 }}
              exit={{ rotate: -60, opacity: 0, scale: 0.6 }}
              transition={{ duration: 0.16 }}
            >
              <X className="size-6" strokeWidth={2} />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    </div>
  );
}
