"use client";

import { CheckCircle2, Lock } from "lucide-react";

import { cn } from "@/lib/utils";
import type { GameState } from "@/types";

interface AnswerKeyPanelProps {
  game: GameState;
}

export function AnswerKeyPanel({ game }: AnswerKeyPanelProps) {
  const revealed = new Set(game.revealedAnswerIds);
  const answers = game.answers.slice().sort((a, b) => a.displayOrder - b.displayOrder);

  return (
    <section className="surface-raised p-3.5" aria-label="Kunci jawaban juri" data-testid="answer-key">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <p className="eyebrow text-gold-200/80">Kunci Jawaban</p>
        <span className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-slate-500">
          Privat juri
        </span>
      </div>
      <ol className="space-y-2">
        {answers.map((answer, index) => {
          const isRevealed = revealed.has(answer.id);
          return (
            <li
              key={answer.id}
              className={cn(
                "rounded-xl border px-3 py-2.5",
                isRevealed
                  ? "border-emerald-400/25 bg-emerald-500/[0.08]"
                  : "border-white/10 bg-white/[0.03]",
              )}
              data-testid={`answer-key-${index + 1}`}
              data-revealed={isRevealed}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-white">
                    {index + 1}. {answer.answerText}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {answer.aliases.length > 0
                      ? `Alias: ${answer.aliases.join(", ")}`
                      : "Tidak ada alias."}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-display text-base font-extrabold text-gold-200">
                    {answer.points}
                  </span>
                  {isRevealed ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-300" aria-label="Sudah dibuka" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-slate-500" aria-label="Belum dibuka" />
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
