"use client";

import { ArrowRight, CheckCircle2, Swords, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { getFaceOffProgress, getTeamName } from "@/engine/game-rules";
import { useSoundEffect } from "@/lib/sounds";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/stores/game-store";
import type { GameState, TeamId } from "@/types";

interface FaceOffPanelProps {
  game: GameState;
  busy: boolean;
}

export function FaceOffPanel({ game, busy }: FaceOffPanelProps) {
  const startMainPlay = useGameStore((state) => state.startMainPlay);
  const play = useSoundEffect();

  if (game.gameStatus !== "FACE_OFF") return null;

  const progress = getFaceOffProgress(game);
  const teamA = game.teams[0];
  const teamB = game.teams[1];
  if (!teamA || !teamB) return null;

  const waitingTeamName = getTeamName(game, game.faceOffTeamId);

  async function handleStart(teamId?: TeamId) {
    if (busy) return;
    const result = await startMainPlay(teamId);
    if (!result.ok) {
      toast.error("Belum bisa memulai Main Play", { description: result.error.message });
      return;
    }
    if (result.events.some((event) => event.type === "ROUND_COMPLETED")) {
      play("roundComplete");
    }
  }

  return (
    <section className="surface-raised p-3.5" aria-label="Ringkasan Face Off">
      <div className="flex items-center justify-between gap-2">
        <p className="eyebrow text-blue-200/70">Skor Face Off</p>
        <Swords className="h-4 w-4 text-blue-200/60" />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <div
          className={cn(
            "rounded-xl border px-3 py-2.5",
            progress.leaderTeamId === teamA.id
              ? "border-blue-300/50 bg-blue-500/15"
              : "border-blue-400/15 bg-blue-500/[0.06]",
          )}
        >
          <p className="truncate text-[0.62rem] font-bold uppercase tracking-[0.16em] text-blue-100/65">
            {teamA.name}
          </p>
          <p className="score-digit mt-1 font-display text-2xl font-extrabold text-white">
            {progress.scoreA}
          </p>
          <p className="mt-0.5 text-[0.65rem] text-slate-500">{progress.attemptsA} jawaban masuk</p>
        </div>
        <div
          className={cn(
            "rounded-xl border px-3 py-2.5",
            progress.leaderTeamId === teamB.id
              ? "border-gold-300/50 bg-gold-400/[0.12]"
              : "border-gold-300/15 bg-gold-400/[0.05]",
          )}
        >
          <p className="truncate text-[0.62rem] font-bold uppercase tracking-[0.16em] text-gold-100/65">
            {teamB.name}
          </p>
          <p className="score-digit mt-1 font-display text-2xl font-extrabold text-white">
            {progress.scoreB}
          </p>
          <p className="mt-0.5 text-[0.65rem] text-slate-500">{progress.attemptsB} jawaban masuk</p>
        </div>
      </div>

      {game.faceOffAnswers.length > 0 ? (
        <div className="no-scrollbar mt-3 max-h-28 space-y-1.5 overflow-y-auto pr-1">
          {game.faceOffAnswers.map((attempt) => (
            <div
              key={attempt.id}
              className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.025] px-2.5 py-1.5 text-xs"
            >
              {attempt.correct ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
              ) : (
                <XCircle className="h-3.5 w-3.5 shrink-0 text-red-300" />
              )}
              <span className="shrink-0 font-medium text-slate-400">
                {getTeamName(game, attempt.teamId)}
              </span>
              <span className="min-w-0 flex-1 truncate text-slate-200">
                {attempt.correct ? attempt.answerText : attempt.input}
              </span>
              {attempt.correct ? (
                <span className="shrink-0 font-display font-bold text-gold-200">
                  {attempt.points}
                </span>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      <div className="mt-3.5">
        {!progress.bothAttempted ? (
          <p className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-xs leading-relaxed text-slate-400">
            Menunggu jawaban {waitingTeamName}. Kedua tim perlu memberikan jawaban awal sebelum
            Main Play dapat dimulai.
          </p>
        ) : progress.isTie && !progress.allAnswersRevealed ? (
          <div className="space-y-2">
            <p className="rounded-xl border border-gold-300/25 bg-gold-400/[0.08] px-3 py-2.5 text-xs leading-relaxed text-gold-100/85">
              Skor Face Off seri. Minta jawaban tambahan lewat input di atas, atau pilih tim utama
              secara manual.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => handleStart(teamA.id)}
                data-testid="choose-team-a"
              >
                Pilih {teamA.name}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => handleStart(teamB.id)}
                data-testid="choose-team-b"
              >
                Pilih {teamB.name}
              </Button>
            </div>
          </div>
        ) : progress.allAnswersRevealed && progress.isTie ? (
          <div className="space-y-2">
            <p className="rounded-xl border border-gold-300/25 bg-gold-400/[0.08] px-3 py-2.5 text-xs leading-relaxed text-gold-100/85">
              Semua jawaban sudah terbuka dan skor tetap seri. Pilih pemenang ronde secara manual.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => handleStart(teamA.id)}
                data-testid="choose-team-a"
              >
                Pilih {teamA.name}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => handleStart(teamB.id)}
                data-testid="choose-team-b"
              >
                Pilih {teamB.name}
              </Button>
            </div>
          </div>
        ) : progress.leaderTeamId ? (
          <Button
            type="button"
            variant="gold"
            className="w-full"
            disabled={busy}
            onClick={() => handleStart()}
            data-testid="start-main-play"
          >
            <Swords className="h-4 w-4" />
            {progress.allAnswersRevealed
              ? "Selesaikan Ronde"
              : `Mulai Main Play — ${getTeamName(game, progress.leaderTeamId)}`}
            <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <p className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-xs leading-relaxed text-slate-400">
            Face Off selesai. Pilih tim utama untuk melanjutkan.
          </p>
        )}
      </div>
    </section>
  );
}
