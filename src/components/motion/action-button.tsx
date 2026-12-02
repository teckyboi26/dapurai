"use client";

import { useState, useRef, useEffect, useCallback, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * ActionButton — DapurAI's consistent async-action feedback.
 *
 * States: normal → loading (spinner + "Adding…") → success (check +
 * "Added!") → back to normal. Errors surface an inline retry state.
 * Duplicate clicks are blocked while loading. Success is shown only
 * AFTER the async operation resolves — never faked.
 *
 * For local (non-API) actions pass `onAction` that returns immediately;
 * the success flash still runs but lasts ~1.2s.
 */
export function ActionButton({
  children,
  onAction,
  successLabel = "Done",
  loadingLabel = "Working…",
  errorLabel = "Failed",
  successDuration = 1400,
  variant = "default",
  size = "default",
  className = "",
  disabled = false,
  ...buttonProps
}: {
  children: ReactNode;
  /** Perform the action; throw (or return false) to signal failure. */
  onAction: () => Promise<void | boolean>;
  successLabel?: string;
  loadingLabel?: string;
  errorLabel?: string;
  successDuration?: number;
  variant?: "default" | "outline" | "secondary" | "ghost" | "destructive" | "link";
  size?: "default" | "xs" | "sm" | "lg" | "icon" | "icon-xs" | "icon-sm" | "icon-lg";
  className?: string;
  disabled?: boolean;
} & Omit<React.ComponentProps<typeof Button>, "onClick" | "children" | "variant" | "size" | "disabled" | "className">) {
  type Phase = "idle" | "loading" | "success" | "error";
  const [phase, setPhase] = useState<Phase>("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const run = useCallback(async () => {
    if (phase === "loading") return; // block double-submit
    setPhase("loading");
    try {
      const result = await onAction();
      if (result === false) {
        setPhase("error");
      } else {
        setPhase("success");
        timerRef.current = setTimeout(() => setPhase("idle"), successDuration);
      }
    } catch {
      setPhase("error");
    }
  }, [onAction, phase, successDuration]);

  const isError = phase === "error";

  return (
    <Button
      variant={isError ? "destructive" : variant}
      size={size}
      className={className}
      disabled={disabled || phase === "loading"}
      onClick={run}
      {...buttonProps}
    >
      <AnimatePresence mode="wait" initial={false}>
        {phase === "loading" && (
          <motion.span
            key="loading"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.7 }}
            transition={{ duration: 0.14 }}
            data-icon="inline-start"
            className="flex items-center"
          >
            <Loader2 className="size-4 animate-spin" />
          </motion.span>
        )}
        {phase === "success" && (
          <motion.span
            key="success"
            initial={{ scale: 0.4, opacity: 0, rotate: -30 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ opacity: 0, scale: 0.7 }}
            transition={{ type: "spring", stiffness: 500, damping: 22 }}
            data-icon="inline-start"
            className="flex items-center"
          >
            <Check className="size-4" strokeWidth={2.5} />
          </motion.span>
        )}
        {phase === "error" && (
          <motion.span
            key="error"
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ opacity: 0, scale: 0.7 }}
            transition={{ type: "spring", stiffness: 500, damping: 22 }}
            data-icon="inline-start"
            className="flex items-center"
          >
            <AlertCircle className="size-4" />
          </motion.span>
        )}
      </AnimatePresence>
      <span>
        {phase === "loading" && loadingLabel}
        {phase === "success" && successLabel}
        {phase === "error" ? `${errorLabel} — tap to retry` : null}
        {phase === "idle" && children}
      </span>
    </Button>
  );
}
