"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";

import { MAX_STRIKES } from "@/engine/game-rules";
import { cn } from "@/lib/utils";

interface StrikeIndicatorProps {
  strikes: number;
  muted?: boolean;
  className?: string;
}

export function StrikeIndicator({ strikes, muted = false, className }: StrikeIndicatorProps) {
  const reducedMotion = useReducedMotion();

  return (
    <div
      className={cn("flex items-center gap-2.5", muted && "opacity-45", className)}
      aria-label={`Strike: ${strikes} dari ${MAX_STRIKES}`}
      data-testid="strike-indicator"
    >
      <div className="flex items-center gap-1.5">
        {Array.from({ length: MAX_STRIKES }, (_, index) => {
          const active = index < strikes;
          return (
            <div
              key={index}
              className={cn(
                "relative flex h-8 w-8 items-center justify-center rounded-lg border sm:h-9 sm:w-9",
                active
                  ? "border-red-400/60 bg-red-500/25 shadow-[0_0_22px_-8px_rgba(239,68,68,0.9)]"
                  : "border-white/10 bg-white/[0.03]",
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
                    className="flex items-center justify-center text-red-300"
                  >
                    <X className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={3.5} />
                  </motion.span>
                ) : (
                  <motion.span
                    key="strike-empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="h-1 w-1 rounded-full bg-slate-600"
                  />
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
      <div className="leading-tight">
        <p className="text-[0.6rem] font-bold uppercase tracking-[0.2em] text-slate-500">Strike</p>
        <p
          className={cn(
            "font-display text-xs font-semibold",
            strikes >= MAX_STRIKES ? "text-red-300" : "text-slate-400",
          )}
        >
          {strikes}/{MAX_STRIKES}
        </p>
      </div>
    </div>
  );
}
