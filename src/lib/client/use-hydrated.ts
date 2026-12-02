"use client";

import { useEffect, useState } from "react";

/**
 * Hydration gate — true only after the component has mounted client-side.
 *
 * Fixes "Hydration failed because the server rendered HTML didn't match
 * the client": pages that read localStorage/sessionStorage during render
 * must render the empty/server-consistent state during hydration, then
 * reveal the storage-backed state on the next frame.
 *
 * Usage:
 *   const hydrated = useHydrated();
 *   const items = hydrated ? readInventory() : [];
 */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    // Defer one frame so React commits the hydration-matching render
    // before the storage-backed content swaps in.
    const raf = requestAnimationFrame(() => setHydrated(true));
    return () => cancelAnimationFrame(raf);
  }, []);
  return hydrated;
}
