/**
 * DapurAI motion tokens — the single source of timing/easing truth.
 * Principle: fast first, beautiful second. Nothing user-blocking.
 */

/** Standard durations (ms) — brief-compliant 150–400ms band. */
export const durations = {
  instant: 100,
  fast: 180,
  base: 260,
  slow: 400,
} as const;

/** Shared easings. */
export const easings = {
  /** Decelerate — for elements entering the screen. */
  out: [0.22, 0.8, 0.36, 1] as const,
  /** Standard UI. */
  standard: [0.4, 0, 0.2, 1] as const,
  /** Spring for playful morphs (FAB, indicators). */
  spring: { type: "spring", stiffness: 400, damping: 30, mass: 0.8 } as const,
  /** Soft spring for large surfaces (drawers, sheets). */
  softSpring: { type: "spring", stiffness: 260, damping: 28 } as const,
} as const;

/** Stagger delay between grouped items (recipe cards, lists). */
export const stagger = {
  item: 0.04,
  maxItems: 8,
} as const;

/** View-transitions (shared-element morphs). */
export const viewTransition = {
  duration: 320,
  easing: "cubic-bezier(0.22, 0.8, 0.36, 1)",
} as const;
