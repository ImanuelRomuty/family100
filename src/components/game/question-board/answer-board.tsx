"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Lock } from "lucide-react";

import { cn } from "@/lib/utils";
import type { AnswerSnapshot } from "@/types";

interface AnswerBoardProps {
  answers: AnswerSnapshot[];
  revealedAnswerIds: string[];
  variant?: "judge" | "display";
}

export function AnswerBoard({ answers, revealedAnswerIds, variant = "judge" }: AnswerBoardProps) {
  const revealed = new Set(revealedAnswerIds);
  const sorted = answers.slice().sort((a, b) => a.displayOrder - b.displayOrder);
  const isDisplay = variant === "display";
  const dense = sorted.length >= 9;

  return (
    <div
      className={cn(
        "grid grid-cols-1 sm:grid-cols-2",
        isDisplay
          ? dense
            ? "gap-2 sm:gap-2.5"
            : "gap-2.5 sm:gap-3"
          : dense
            ? "gap-1.5 sm:gap-2"
            : "gap-2 sm:gap-2.5",
      )}
      aria-label="Papan jawaban"
      data-testid="answer-board"
    >
      {sorted.map((answer, index) => {
        const isRevealed = revealed.has(answer.id);
        return (
          <AnswerSlot
            key={answer.id}
            answer={answer}
            order={index + 1}
            revealed={isRevealed}
            isDisplay={isDisplay}
            dense={dense}
          />
        );
      })}
    </div>
  );
}

function AnswerSlot({
  answer,
  order,
  revealed,
  isDisplay,
  dense,
}: {
  answer: AnswerSnapshot;
  order: number;
  revealed: boolean;
  isDisplay: boolean;
  dense: boolean;
}) {
  const reducedMotion = useReducedMotion();

  return (
    <div
      className={cn(
        "answer-slot overflow-hidden",
        isDisplay
          ? dense
            ? "h-14 sm:h-16"
            : "h-[4.5rem] sm:h-[5.25rem]"
          : dense
            ? "h-12 sm:h-14"
            : "h-16 sm:h-[4.5rem]",
        revealed ? "answer-slot-revealed" : "answer-slot-hidden",
      )}
      aria-label={
        revealed
          ? `Jawaban ${order}: ${answer.answerText}, ${answer.points} poin`
          : `Jawaban ${order} belum terbuka`
      }
      data-testid={`answer-slot-${order}`}
      data-revealed={revealed}
    >
      <AnimatePresence mode="wait" initial={false}>
        {revealed ? (
          <motion.div
            key="revealed"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={cn("flex h-full w-full items-center", dense ? "gap-2.5 px-3" : "gap-3 px-3.5")}
          >
            <span
              className={cn(
                "flex shrink-0 items-center justify-center bg-signal font-display font-bold text-signal-foreground",
                isDisplay
                  ? dense
                    ? "h-9 w-9 text-lg sm:h-10 sm:w-10 sm:text-xl"
                    : "h-12 w-12 text-xl sm:h-14 sm:w-14 sm:text-2xl"
                  : dense
                    ? "h-8 w-8 text-sm"
                    : "h-9 w-9 text-sm",
              )}
            >
              {order}
            </span>
            <span
              className={cn(
                "min-w-0 flex-1 truncate font-display font-semibold text-paper",
                isDisplay
                  ? dense
                    ? "text-lg sm:text-2xl"
                    : "text-2xl sm:text-3xl"
                  : dense
                    ? "text-base sm:text-lg"
                    : "text-lg sm:text-xl",
              )}
            >
              {answer.answerText}
            </span>
            <span
              className={cn(
                "score-digit shrink-0 font-display font-bold text-signal",
                isDisplay
                  ? dense
                    ? "text-2xl sm:text-3xl"
                    : "text-3xl sm:text-4xl"
                  : dense
                    ? "text-lg sm:text-xl"
                    : "text-xl sm:text-2xl",
              )}
            >
              {answer.points}
            </span>
          </motion.div>
        ) : (
          <motion.div
            key="hidden"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.16 }}
            className={cn("flex h-full w-full items-center", dense ? "gap-2.5 px-3" : "gap-3 px-3.5")}
          >
            <span
              className={cn(
                "flex shrink-0 items-center justify-center bg-ink-700 font-display font-bold text-paper",
                isDisplay
                  ? dense
                    ? "h-9 w-9 text-xl sm:h-10 sm:w-10 sm:text-2xl"
                    : "h-12 w-12 text-2xl sm:h-14 sm:w-14 sm:text-3xl"
                  : dense
                    ? "h-8 w-8 text-sm"
                    : "h-9 w-9 text-base",
              )}
            >
              {order}
            </span>
            {isDisplay ? (
              <span className="flex-1" aria-hidden />
            ) : (
              <span className="flex flex-1 items-center justify-center">
                <Lock className="h-4 w-4 text-muted-foreground" />
              </span>
            )}
            <span className={cn("shrink-0 font-display font-bold text-muted-foreground", isDisplay ? "text-lg" : "text-sm")}>
              ?
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
