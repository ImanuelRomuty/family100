"use client";

import { ScrollText } from "lucide-react";

import type { GameState, JudgeDecisionKind } from "@/types";

const KIND_LABELS: Record<JudgeDecisionKind, string> = {
  accept: "Diterima",
  reject: "Ditolak",
  manual_override: "Override manual",
  add_strike: "Strike",
  start_steal: "Steal dimulai",
  steal_success: "Steal berhasil",
  steal_failed: "Steal gagal",
  switch_team: "Alih giliran",
  start_main_play: "Main Play",
  award_round: "Poin ronde",
};

interface DecisionLogProps {
  game: GameState;
}

export function DecisionLog({ game }: DecisionLogProps) {
  const decisions = (game.judgeDecisions ?? []).slice().reverse().slice(0, 12);

  return (
    <section className="surface p-3.5" aria-label="Log keputusan juri" data-testid="decision-log">
      <div className="mb-2.5 flex items-center gap-2">
        <ScrollText className="h-3.5 w-3.5 text-muted-foreground" />
        <p className="eyebrow">Log Keputusan Juri</p>
      </div>
      {decisions.length === 0 ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          Belum ada keputusan. Setiap terima, tolak, override, strike, dan steal akan tercatat di sini.
        </p>
      ) : (
        <ol className="max-h-56 space-y-2 overflow-y-auto pr-1">
          {decisions.map((decision) => (
            <li
              key={decision.id}
              className="rounded-md border border-border bg-ink-950 px-2.5 py-2"
            >
              <p className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                {KIND_LABELS[decision.kind]}
              </p>
              <p className="mt-0.5 text-xs text-paper">
                {decision.input
                  ? `"${decision.input}"`
                  : decision.answerText ?? "Tanpa input peserta"}
                {decision.answerText && decision.kind !== "reject"
                  ? ` → ${decision.answerText}`
                  : ""}
                {decision.points > 0 ? ` · ${decision.points} poin` : ""}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
