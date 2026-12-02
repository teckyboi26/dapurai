"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Horizontal snap carousel:
 * - Native CSS scroll-snap (smooth on touch + trackpad).
 * - Mouse drag support on desktop (pointer events).
 * - Arrow controls, vertically centred on the CARDS, parked OUTSIDE the
 *   scroll area in a side gutter so they never overlap imagery.
 * - Scroll-snap-padding keeps the first & last cards fully reachable.
 * - Position dots on touch devices.
 * - No autoplay. Vertical scrolling is never captured.
 *
 * Layout note: the track renders inside a negative-margin wrapper so
 * cards scroll edge-to-edge of the content column, while the arrows
 * live in the outer gutters (-left-2/-right-2 beyond the wrapper).
 */
export function Carousel({
  children,
  itemClassName = "",
  ariaLabel = "carousel",
  scrollAmount = 2,
}: {
  children: React.ReactNode[];
  itemClassName?: string;
  ariaLabel?: string;
  /** Cards to scroll per arrow click. */
  scrollAmount?: number;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [showArrows, setShowArrows] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const dragState = useRef<{ startX: number; scrollLeft: number } | null>(null);

  const updateIndex = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const item = track.querySelector<HTMLElement>(`[data-carousel-item]:first-child`);
    if (!item) return;
    const styles = window.getComputedStyle(track);
    const gap = parseFloat(styles.columnGap || styles.gap || "12") || 12;
    const itemWidth = item.offsetWidth + gap;
    const idx = Math.round(track.scrollLeft / itemWidth);
    setActiveIndex(Math.max(0, Math.min(idx, children.length - 1)));
  }, [children.length]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const overflow = track.scrollWidth > track.clientWidth + 8;
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    setShowArrows(overflow && finePointer);
    // Recompute on resize (responsive).
    const ro = new ResizeObserver(() => {
      const t = trackRef.current;
      if (!t) return;
      setShowArrows(t.scrollWidth > t.clientWidth + 8 && window.matchMedia("(pointer: fine)").matches);
    });
    ro.observe(track);
    return () => ro.disconnect();
  }, [children]);

  const scrollBy = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const item = track.querySelector<HTMLElement>(`[data-carousel-item]:first-child`);
    if (!item) return;
    const styles = window.getComputedStyle(track);
    const gap = parseFloat(styles.columnGap || styles.gap || "12") || 12;
    const itemWidth = item.offsetWidth + gap;
    track.scrollBy({ left: direction * itemWidth * scrollAmount, behavior: "smooth" });
  };

  return (
    <div className="relative">
      {/* Track: edge-to-edge scrolling with snap padding so the first and
          last cards land fully inside the viewport at their snap points. */}
      <div
        ref={trackRef}
        role="region"
        aria-label={ariaLabel}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-5 pb-2 [scroll-snap-stop:always] [scroll-padding:1.25rem] [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={updateIndex}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse") return;
          const track = trackRef.current;
          if (!track) return;
          dragState.current = {
            startX: e.clientX,
            scrollLeft: track.scrollLeft,
          };
        }}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse" || !dragState.current) return;
          const track = trackRef.current;
          if (!track) return;
          const dx = e.clientX - dragState.current.startX;
          track.scrollLeft = dragState.current.scrollLeft - dx;
        }}
        onPointerUp={() => {
          dragState.current = null;
        }}
        onPointerLeave={() => {
          dragState.current = null;
        }}
      >
        {children.map((child, i) => (
          <div
            key={i}
            data-carousel-item
            className={`shrink-0 snap-start ${itemClassName}`}
          >
            {child}
          </div>
        ))}
      </div>

      {/* Desktop arrows — parked in the outer gutters, vertically centred
          on the card row (top-1/2 of the whole carousel block, which the
          track fills), with a cream ring so they stay readable over any
          background. */}
      {showArrows && (
        <>
          <button
            type="button"
            aria-label="Scroll left"
            onClick={() => scrollBy(-1)}
            className="absolute -left-5 top-1/2 z-10 hidden size-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card shadow-md transition-colors hover:bg-secondary md:flex"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Scroll right"
            onClick={() => scrollBy(1)}
            className="absolute -right-5 top-1/2 z-10 hidden size-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card shadow-md transition-colors hover:bg-secondary md:flex"
          >
            <ChevronRight className="size-4" />
          </button>
        </>
      )}

      {/* Position dots (touch devices) */}
      {!showArrows && children.length > 1 && (
        <div className="flex justify-center gap-1.5 pt-1">
          {children.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Go to item ${i + 1}`}
              onClick={() => {
                const track = trackRef.current;
                const item = track?.querySelector<HTMLElement>(`[data-carousel-item]:nth-child(${i + 1})`);
                item?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
              }}
              className={`h-1.5 rounded-full transition-all ${
                i === activeIndex ? "w-4 bg-primary" : "w-1.5 bg-muted-foreground/30"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
