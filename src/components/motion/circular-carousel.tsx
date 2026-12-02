"use client";

import { useRef, useState, useCallback, useEffect, useMemo } from "react";
import { motion, useMotionValue, useTransform } from "framer-motion";
import { Check } from "lucide-react";
import { CUISINE_OPTIONS, type CuisineOptionId } from "@/constants";
import { cuisineImage } from "@/lib/cuisine-images";
import { useHydrated } from "@/lib/client/use-hydrated";

/**
 * Circular cuisine explorer — DapurAI's signature discovery interaction.
 *
 * Cards sit on an arc; dragging (mouse or touch) rotates the ring; the
 * card nearest the focus position (front-center) is selected. Release
 * snaps the nearest card into focus. Accessible fallback: the cuisine
 * labels render as a hidden list of buttons for keyboard/AT users.
 *
 * Reduced-motion: rotation still works (it's direct manipulation), but
 * snap/settle is instant rather than animated.
 */
export function CircularCuisineExplorer({
  selected,
  onSelect,
  disabled = false,
}: {
  selected: string;
  onSelect: (id: CuisineOptionId) => void;
  disabled?: boolean;
}) {
  const hydrated = useHydrated();
  // Items are primary cuisines; ids are always valid CuisineOptionIds.
  const handleSelect = onSelect;
  // Only the six primary cuisines — Random/Surprise/All stay in the
  // conventional grid below; a ring wants equal visual weight items.
  const items = useMemo(
    () => CUISINE_OPTIONS.filter((c) => !["random", "surprise", "all"].includes(c.id)),
    []
  );
  const count = items.length;

  const rotation = useMotionValue(0);
  const [dragging, setDragging] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(() => {
    const idx = items.findIndex((c) => c.id === selected);
    return idx < 0 ? 0 : idx;
  });
  const lastAngleRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Angle step between items (deg). 6 items → 60°.
  const step = 360 / count;

  /** Index whose card is at the front (top of the arc). */
  const indexFromRotation = useCallback(
    (r: number) => {
      // Rotation r positions item i at angle (i * step + r). Front = 0.
      const raw = ((-r / step) % count + count) % count;
      return Math.round(raw) % count;
    },
    [step, count]
  );

  /** Rotation that brings item i to the front. */
  const rotationForIndex = useCallback(
    (i: number) => {
      // Keep continuity: nearest equivalent of -i*step to current value.
      const target = -i * step;
      const current = rotation.get();
      const k = Math.round((current - target) / 360);
      return target + k * 360;
    },
    [step, rotation]
  );

  // Snap after drag ends. setState runs inside rAF (not synchronously in
  // the effect body), and we compute + announce in the same pass.
  const announceRef = useRef<string>(items[focusedIndex]?.id);
  useEffect(() => {
    if (dragging) return;
    const r = rotation.get();
    const idx = indexFromRotation(r);
    const target = rotationForIndex(idx);
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      rotation.set(target);
      // Defer state updates out of the effect body.
      requestAnimationFrame(() => {
        if (idx !== focusedIndex) setFocusedIndex(idx);
        const id = items[idx]?.id;
        if (id && id !== announceRef.current) {
          announceRef.current = id;
          if (id !== selected) handleSelect(id);
        }
      });
      return;
    }
    // Smooth settle to the snap point; update focus + announce at the end.
    const start = r;
    const delta = target - start;
    if (Math.abs(delta) < 0.5) {
      requestAnimationFrame(() => {
        if (idx !== focusedIndex) setFocusedIndex(idx);
        const id = items[idx]?.id;
        if (id && id !== announceRef.current) {
          announceRef.current = id;
          if (id !== selected) handleSelect(id);
        }
      });
      return;
    }
    const t0 = performance.now();
    const dur = 260;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      rotation.set(start + delta * eased);
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setFocusedIndex(idx);
        const id = items[idx]?.id;
        if (id && id !== announceRef.current) {
          announceRef.current = id;
          if (id !== selected) handleSelect(id);
        }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragging, rotation, indexFromRotation, rotationForIndex, focusedIndex, items, selected]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (disabled) return;
    setDragging(true);
    lastAngleRef.current = angleOf(e, containerRef.current);
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging || lastAngleRef.current === null) return;
    const a = angleOf(e, containerRef.current);
    let delta = a - lastAngleRef.current;
    // Wrap-around shortest delta
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    rotation.set(rotation.get() + delta);
    lastAngleRef.current = a;
  };

  const endDrag = () => {
    setDragging(false);
    lastAngleRef.current = null;
  };

  return (
    <div className="relative select-none">
      {/* Ring — rendered post-hydration: framer-motion transform styles
          differ between SSR and client, which would fail hydration. */}
      {!hydrated ? (
        <div className="mx-auto aspect-square w-full max-w-[340px]" aria-hidden="true" />
      ) : (
      <div
        ref={containerRef}
        className="relative z-0 mx-auto aspect-square w-full max-w-[340px] touch-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        role="application"
        aria-label="Cuisine carousel — drag to rotate"
      >
        {/* Focus guide — front-center line */}
        <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-0 w-10 border-t-2 border-dashed border-primary/40" />

        {items.map((item, i) => {
          const angle = i * step;
          // Arc geometry: cards placed on an ellipse, front at top-center.
          const isFocused = i === focusedIndex;
          return (
            <RingCard
              key={item.id}
              item={item}
              angle={angle}
              rotation={rotation}
              isFocused={isFocused}
              disabled={disabled}
              onSelect={() => {
                // Click-to-focus (tapping a card rotates it to front).
                const target = rotationForIndex(i);
                const start = rotation.get();
                const delta = target - start;
                if (Math.abs(delta) < 1) {
                  handleSelect(item.id);
                  return;
                }
                const t0 = performance.now();
                const dur = 320;
                const tick = (t: number) => {
                  const p = Math.min(1, (t - t0) / dur);
                  const eased = 1 - Math.pow(1 - p, 3);
                  rotation.set(start + delta * eased);
                  if (p < 1) requestAnimationFrame(tick);
                };
                requestAnimationFrame(tick);
              }}
            />
          );
        })}

        {/* Center: focused cuisine name */}
        <motion.div
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"
          animate={{ opacity: dragging ? 0.35 : 1 }}
          transition={{ duration: 0.15 }}
        >
          <motion.div
            key={items[focusedIndex]?.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
          >
            <p className="text-2xl font-semibold tracking-tight text-foreground">
              {items[focusedIndex]?.label}
            </p>
            <p className="mx-auto mt-1 max-w-[180px] text-xs leading-snug text-muted-foreground">
              {items[focusedIndex]?.description}
            </p>
          </motion.div>
        </motion.div>
      </div>
      )}

      {/* Accessible alternative: plain radio-style buttons (visually hidden
          from sighted users; fully operable by keyboard/screen reader). */}
      <fieldset className="sr-only">
        <legend>Cuisine selector</legend>
        {items.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={selected === c.id}
            onClick={() => handleSelect(c.id)}
          >
            {c.label}
          </button>
        ))}
      </fieldset>
    </div>
  );
}

/** One card on the ring. */
function RingCard({
  item,
  angle,
  rotation,
  isFocused,
  disabled,
  onSelect,
}: {
  item: { id: string; label: string; description: string };
  angle: number;
  rotation: ReturnType<typeof useMotionValue<number>>;
  isFocused: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  // Card position from (angle + rotation). We transform x/y/scale so the
  // browser only animates cheap properties.
  // Arc geometry in PIXELS, relative to the 340px container (cards are
  // absolutely centered at left-1/2 top-1/2). Front position (a = -90°)
  // sits at the top of the arc; back cards spread horizontally and push
  // down — a 3D-feeling ring without perspective transforms.
  // Radii tuned to the 340px container: 120px horizontal, 118px vertical.
  const x = useTransform(rotation, (r) => {
    const a = ((angle + r) * Math.PI) / 180;
    return Math.sin(a) * 112;
  });
  const y = useTransform(rotation, (r) => {
    const a = ((angle + r) * Math.PI) / 180;
    // Front (a = -90°): y = 88. Back (a = 90°): y = 150. The front card
    // (centered at ~88px, half-height ~70px) sits fully inside the ring.
    return 119 + Math.cos(a) * 31;
  });
  const scale = useTransform(rotation, (r) => {
    const a = ((angle + r) * Math.PI) / 180;
    const frontness = (1 - Math.cos(a)) / 2; // 0 front, 1 back
    return 1 - frontness * 0.42;
  });
  const zIndex = useTransform(rotation, (r) => {
    const a = ((angle + r) * Math.PI) / 180;
    const frontness = (1 - Math.cos(a)) / 2;
    return Math.round(100 - frontness * 100);
  });
  const opacity = useTransform(rotation, (r) => {
    const a = ((angle + r) * Math.PI) / 180;
    const frontness = (1 - Math.cos(a)) / 2;
    return 1 - frontness * 0.5;
  });

  return (
    <motion.button
      type="button"
      aria-label={`${item.label} cuisine${isFocused ? " (focused)" : ""}`}
      disabled={disabled}
      onClick={(e) => {
        // Only treat as tap-select when the pointer didn't drag.
        if (Math.abs(e.detail) === 0) return;
        onSelect();
      }}
      className="absolute left-1/2 top-1/2 w-[104px] sm:w-[120px]"
      style={{ x, y, scale, zIndex, opacity, translateX: "-50%", translateY: "-50%" }}
    >
      <div
        className={`overflow-hidden rounded-xl ring-2 transition-shadow ${
          isFocused ? "ring-primary shadow-md" : "ring-border/60"
        }`}
      >
        <div className="relative aspect-[3/4]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cuisineImage(item.id, 240, 320)}
            alt=""
            draggable={false}
            className="h-full w-full object-cover"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
          <p className="absolute inset-x-0 bottom-0 truncate p-1.5 text-center text-[0.7rem] font-semibold text-white">
            {item.label}
          </p>
          {isFocused && (
            <span className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Check className="size-2.5" strokeWidth={3} />
            </span>
          )}
        </div>
      </div>
    </motion.button>
  );
}

function angleOf(e: React.PointerEvent, container: HTMLElement | null): number {
  if (!container) return 0;
  const rect = container.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  return (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
}
