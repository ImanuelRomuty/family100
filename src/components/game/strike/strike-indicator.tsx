"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";

import { MAX_STRIKES } from "@/engine/game-rules";
import { cn } from "@/lib/utils";

interface StrikeIndicatorProps {
  strikes: number;
  muted?: boolean;
  className?: string;
  size?: "default" | "display";
}

export function StrikeIndicator({ strikes, muted = false, className, size = "default" }: StrikeIndicatorProps) {
  const reducedMotion = useReducedMotion();
  const display = size === "display";

  return (
    <div
      className={cn("flex items-center", display ? "gap-3.5" : "gap-2.5", muted && "opacity-45", className)}
      aria-label={`Strike: ${strikes} dari ${MAX_STRIKES}`}
      data-testid="strike-indicator"
    >
      <div className={cn("flex items-center", display ? "gap-2" : "gap-1.5")}>
        {Array.from({ length: MAX_STRIKES }, (_, index) => {
          const active = index < strikes;
          return (
            <div
              key={index}
              className={cn(
                "relative flex items-center justify-center rounded-md border",
                display ? "h-12 w-12 sm:h-14 sm:w-14" : "h-10 w-10 sm:h-11 sm:w-11",
                active ? "border-strike bg-strike/20" : "border-border bg-ink-950",
              )}
              data-testid={`strike-mark-${index + 1}`}
              data-active={active}
            >
              <AnimatePresence initial={false}>
                {active ? (
                  <motion.span
                    key="strike-x"
                    initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 2.1, rotate: -14 }}
                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                    exit={{ opacity: 0, scale: 0.5 }}
                    transition={{ type: "spring", stiffness: 340, damping: 18 }}
                    className="flex items-center justify-center text-strike"
                  >
                    <X className={display ? "h-7 w-7 sm:h-8 sm:w-8" : "h-5 w-5 sm:h-6 sm:w-6"} strokeWidth={3.5} />
                  </motion.span>
                ) : (
                  <motion.span
                    key="strike-empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="h-1 w-1 rounded-full bg-ink-600"
                  />
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
      <div className="leading-tight">
        <p className="text-[0.6rem] font-bold uppercase tracking-[0.2em] text-muted-foreground">Strike</p>
        <p
          className={cn(
            "font-display font-semibold",
            display ? "text-sm" : "text-xs",
            strikes >= MAX_STRIKES ? "text-strike" : "text-muted-foreground",
          )}
        >
          {strikes}/{MAX_STRIKES}
        </p>
      </div>
    </div>
  );
}
