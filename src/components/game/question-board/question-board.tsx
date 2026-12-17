"use client";

import { Badge } from "@/components/ui/badge";
import type { GameQuestion } from "@/types";

interface QuestionBoardProps {
  question: GameQuestion;
  revealedCount: number;
  answerCount: number;
  currentRound: number;
  totalRounds: number;
}

export function QuestionBoard({
  question,
  revealedCount,
  answerCount,
  currentRound,
  totalRounds,
}: QuestionBoardProps) {
  return (
    <div className="relative px-4 pb-4 pt-5 sm:px-6 sm:pb-5 sm:pt-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">{question.categoryName || "Tanpa kategori"}</Badge>
          <span className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Ronde {currentRound} dari {totalRounds}
          </span>
        </div>
        <span className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-slate-500">
          {revealedCount}/{answerCount} jawaban terbuka
        </span>
      </div>

      <h1
        className="mx-auto mt-4 max-w-5xl text-balance text-center font-display text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl xl:text-[2.1rem]"
        data-testid="current-question"
      >
        {question.questionText}
      </h1>
    </div>
  );
}
