"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Lock } from "lucide-react";

import { cn } from "@/lib/utils";
import type { AnswerSnapshot } from "@/types";

interface AnswerBoardProps {
  answers: AnswerSnapshot[];
  revealedAnswerIds: string[];
}

export function AnswerBoard({ answers, revealedAnswerIds }: AnswerBoardProps) {
  const revealed = new Set(revealedAnswerIds);
  const sorted = answers.slice().sort((a, b) => a.displayOrder - b.displayOrder);

  return (
    <div
      className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3"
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
}: {
  answer: AnswerSnapshot;
  order: number;
  revealed: boolean;
}) {
  const reducedMotion = useReducedMotion();

  return (
    <div
      className={cn(
        "answer-slot h-[3.4rem] overflow-hidden sm:h-[3.75rem]",
        revealed ? "answer-slot-revealed" : "answer-slot-hidden",
      )}
      style={{ perspective: 1200 }}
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
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, rotateX: -82, y: 6 }}
            animate={{ opacity: 1, rotateX: 0, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, rotateX: 80 }}
            transition={{ duration: reducedMotion ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="flex h-full w-full items-center gap-3 px-3.5"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-gold-300/30 bg-gold-300/10 font-display text-[0.65rem] font-bold text-gold-100">
              {order}
            </span>
            <span className="min-w-0 flex-1 truncate font-display text-base font-semibold text-white sm:text-lg">
              {answer.answerText}
            </span>
            <span className="shrink-0 font-display text-lg font-extrabold text-gold-200 sm:text-xl">
              {answer.points}
            </span>
          </motion.div>
        ) : (
          <motion.div
            key="hidden"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, rotateX: -70 }}
            transition={{ duration: reducedMotion ? 0 : 0.18 }}
            className="flex h-full w-full items-center gap-3 px-3.5"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-blue-300/20 bg-blue-500/10 font-display text-[0.65rem] font-bold text-blue-100/60">
              {order}
            </span>
            <span className="flex flex-1 items-center justify-center">
              <Lock className="h-4 w-4 text-blue-200/35" />
            </span>
            <span className="shrink-0 font-display text-sm font-bold text-gold-200/30">?</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
