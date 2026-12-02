"use client";

import { motion } from "framer-motion";

/**
 * Circular cooking progress ring — shows step progress as an animated
 * arc. The inner text counts completed steps; the arc grows as steps
 * complete. Pure SVG + transform animation (cheap, 60fps).
 */
export function CookingProgressRing({
  current,
  total,
  completed,
}: {
  current: number;
  total: number;
  completed: number;
}) {
  const size = 88;
  const stroke = 7;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const progress = total > 0 ? completed / total : 0;
  const offset = circumference * (1 - progress);

  return (
    <div className="relative" role="img" aria-label={`Step ${current + 1} of ${total}, ${completed} completed`}>
      <svg width={size} height={size} className="-rotate-90">
        {/* Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--secondary)"
          strokeWidth={stroke}
        />
        {/* Progress arc */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--primary)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={false}
          animate={{ strokeDashoffset: offset }}
          transition={{ type: "spring", stiffness: 120, damping: 20 }}
        />
        {/* Step markers around the ring */}
        {Array.from({ length: total }).map((_, i) => {
          const angle = (i / total) * 2 * Math.PI;
          const cx = size / 2 + r * 0.82 * Math.cos(angle);
          const cy = size / 2 + r * 0.82 * Math.sin(angle);
          const done = i < completed;
          return (
            <motion.circle
              key={i}
              cx={cx}
              cy={cy}
              r={done ? 3.2 : 2.2}
              fill={done ? "var(--primary)" : "var(--muted-foreground)"}
              initial={false}
              animate={{ scale: done ? 1.15 : 1 }}
              className={i === current ? "opacity-100" : "opacity-60"}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-semibold tabular-nums">
          {completed}
          <span className="text-sm text-muted-foreground">/{total}</span>
        </span>
        <span className="text-[0.6rem] font-medium uppercase tracking-wide text-muted-foreground">
          steps
        </span>
      </div>
    </div>
  );
}
