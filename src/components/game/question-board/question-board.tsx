"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { GameQuestion } from "@/types";

interface QuestionBoardProps {
  question: GameQuestion;
  revealedCount: number;
  answerCount: number;
  currentRound: number;
  totalRounds: number;
  variant?: "judge" | "display";
}

export function QuestionBoard({
  question,
  revealedCount,
  answerCount,
  currentRound,
  totalRounds,
  variant = "judge",
}: QuestionBoardProps) {
  const display = variant === "display";

  return (
    <div className={cn("relative", display ? "px-4 pb-3 pt-4 sm:px-6 sm:pb-3.5 sm:pt-5" : "px-4 pb-3 pt-4 sm:px-6 sm:pb-4 sm:pt-5")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="gold">{question.categoryName || "Tanpa kategori"}</Badge>
          <span className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Ronde {currentRound} dari {totalRounds}
          </span>
        </div>
        <span className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          {revealedCount}/{answerCount} jawaban terbuka
        </span>
      </div>

      <h1
        className={cn(
          "mx-auto mt-3 max-w-5xl text-balance text-center font-display font-bold leading-[1.12] tracking-tight text-paper",
          display ? "text-3xl sm:text-5xl xl:text-6xl" : "text-3xl sm:text-4xl xl:text-5xl",
        )}
        data-testid="current-question"
      >
        {question.questionText}
      </h1>
    </div>
  );
}
