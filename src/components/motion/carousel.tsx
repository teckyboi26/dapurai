"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Horizontal snap carousel:
 * - Native CSS scroll-snap (smooth on touch + trackpad).
 * - Mouse drag support on desktop (pointer events, momentum-free).
 * - Arrow controls; hidden on touch-only devices.
 * - Scroll-position dots for context.
 * - No autoplay (by design). Vertical scrolling is never captured.
 */
export function Carousel({
  children,
  itemClassName = "",
  ariaLabel = "carousel",
}: {
  children: React.ReactNode[];
  itemClassName?: string;
  ariaLabel?: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [showArrows, setShowArrows] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  // Drag state (pointer events work for both mouse and touch).
  const dragState = useRef<{ startX: number; scrollLeft: number } | null>(null);

  const updateIndex = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const item = track.querySelector<HTMLElement>(`[data-carousel-item]:first-child`);
    if (!item) return;
    const itemWidth = item.offsetWidth + 12; // + gap
    const idx = Math.round(track.scrollLeft / itemWidth);
    setActiveIndex(Math.max(0, Math.min(idx, children.length - 1)));
  }, [children.length]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    // Show arrows only when content overflows and a fine pointer exists.
    const overflow = track.scrollWidth > track.clientWidth + 8;
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    setShowArrows(overflow && finePointer);
  }, [children]);

  const scrollBy = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const item = track.querySelector<HTMLElement>(`[data-carousel-item]:first-child`);
    if (!item) return;
    const itemWidth = item.offsetWidth + 12;
    track.scrollBy({ left: direction * itemWidth * 2, behavior: "smooth" });
  };

  return (
    <div className="relative">
      <div
        ref={trackRef}
        role="region"
        aria-label={ariaLabel}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={updateIndex}
        onPointerDown={(e) => {
          // Mouse drag only (touch has native scrolling).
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

      {/* Desktop arrows */}
      {showArrows && (
        <>
          <button
            type="button"
            aria-label="Scroll left"
            onClick={() => scrollBy(-1)}
            className="absolute -left-4 top-1/2 z-10 hidden size-8 -translate-y-1/2 items-center justify-center rounded-full border bg-card shadow-sm transition-colors hover:bg-secondary md:flex"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Scroll right"
            onClick={() => scrollBy(1)}
            className="absolute -right-4 top-1/2 z-10 hidden size-8 -translate-y-1/2 items-center justify-center rounded-full border bg-card shadow-sm transition-colors hover:bg-secondary md:flex"
          >
            <ChevronRight className="size-4" />
          </button>
        </>
      )}

      {/* Position dots (touch) */}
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
