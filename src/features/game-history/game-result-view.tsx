"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Clock,
  Crown,
  Handshake,
  History,
  Home,
  ListChecks,
  RotateCcw,
  Trophy,
} from "lucide-react";

import { AnimatedNumber } from "@/components/shared/animated-number";
import { Confetti } from "@/components/shared/confetti";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { loadGameWithRounds } from "@/database/repositories/games-repository";
import { gameJudgePath } from "@/lib/game-routes";
import { getGameOutcome, getTeamNameFromRecord } from "@/lib/game-labels";
import { getErrorMessage } from "@/lib/errors";
import { useSoundEffect } from "@/lib/sounds";
import { cn, formatDateTime, formatDuration, formatPoints } from "@/lib/utils";
import { TEAM_A_ID, type GameRecord, type GameRoundRecord, type GameWithRounds } from "@/types";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: GameWithRounds };

export function GameResultView({ gameId }: { gameId: string }) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const play = useSoundEffect();
  const playedRef = useRef<string | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });

    if (!gameId) {
      setState({ status: "error", message: "ID permainan tidak valid." });
      return;
    }

    loadGameWithRounds(gameId)
      .then((data) => {
        if (cancelled) return;
        if (!data) {
          setState({ status: "error", message: "Permainan tidak ditemukan di browser ini." });
          return;
        }
        setState({ status: "ready", data });
      })
      .catch((cause) => {
        if (cancelled) return;
        setState({ status: "error", message: getErrorMessage(cause) });
      });

    return () => {
      cancelled = true;
    };
  }, [gameId]);

  useEffect(() => {
    if (state.status !== "ready") return;
    if (state.data.game.status !== "GAME_COMPLETED") return;
    if (playedRef.current === state.data.game.id) return;
    playedRef.current = state.data.game.id;

    const outcome = getGameOutcome(state.data.game);
    const timeout = window.setTimeout(() => {
      play(outcome.isDraw ? "roundComplete" : "winner");
    }, 320);
    return () => window.clearTimeout(timeout);
  }, [play, state]);

  if (state.status === "loading") {
    return (
      <div className="mx-auto w-full max-w-[1100px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="space-y-4">
          <Skeleton className="mx-auto h-6 w-40" />
          <Skeleton className="mx-auto h-16 w-2/3" />
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="mx-auto flex min-h-[65vh] w-full max-w-2xl flex-col items-center justify-center px-6 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-red-400/25 bg-red-500/10 text-red-200">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="font-display text-2xl font-bold text-white">Hasil tidak dapat dibuka</h1>
        <p className="mt-2 text-sm text-muted-foreground">{state.message}</p>
        <Link href="/dashboard" className={cn(buttonVariants({ variant: "gold" }), "mt-6")}>
          <Home className="h-4 w-4" />
          Kembali ke Dashboard
        </Link>
      </div>
    );
  }

  const { game, rounds } = state.data;

  if (game.status !== "GAME_COMPLETED") {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
        <EmptyState
          icon={ListChecks}
          title="Permainan ini belum selesai"
          description="Hasil akhir baru tersedia setelah ronde terakhir dikonfirmasi dan poinnya dibagikan."
          action={
            <Link href={gameJudgePath(game.id)} className={cn(buttonVariants({ variant: "gold" }))}>
              <ArrowRight className="h-4 w-4" />
              Lanjutkan Permainan
            </Link>
          }
        />
      </div>
    );
  }

  const outcome = getGameOutcome(game);
  const durationMs = Math.max(0, (game.finishedAt ?? game.updatedAt) - game.createdAt);
  const sortedRounds = rounds.slice().sort((a, b) => a.roundNumber - b.roundNumber);
  const winnerSide = outcome.isDraw ? null : outcome.winnerId === TEAM_A_ID ? "A" : "B";

  return (
    <div className="relative mx-auto w-full max-w-[1100px] px-4 py-8 pb-20 sm:px-6 sm:py-10 lg:px-8">
      {!outcome.isDraw ? <Confetti count={72} /> : null}

      <motion.section
        initial={reducedMotion ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-[2rem] border border-gold-300/20 bg-gradient-to-b from-navy-800 via-navy-900 to-navy-950 px-5 py-9 text-center shadow-panel sm:px-10 sm:py-12"
        data-testid="result-page"
      >
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute left-1/2 top-0 h-72 w-[560px] -translate-x-1/2 -translate-y-1/3 rounded-full bg-gold-400/[0.14] blur-[100px]" />
          <div className="absolute -left-24 bottom-0 h-64 w-64 rounded-full bg-blue-600/15 blur-[100px]" />
          <div className="absolute inset-0 dot-grid opacity-20 [mask-image:radial-gradient(ellipse_at_center,black,transparent_78%)]" />
        </div>

        <div className="relative">
          <Badge variant="gold" className="mb-5">
            <Trophy className="h-3 w-3" />
            Permainan selesai
          </Badge>

          <motion.div
            initial={reducedMotion ? false : { scale: 0.6, opacity: 0, rotate: -10 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 210, damping: 18, delay: 0.1 }}
            className="relative mx-auto flex h-24 w-24 items-center justify-center rounded-[1.7rem] border border-gold-300/35 bg-gradient-to-br from-gold-200 via-gold-400 to-amber-600 text-navy-950 shadow-glow-gold"
          >
            <div className="absolute inset-x-2 top-1.5 h-1/2 rounded-t-[1.2rem] bg-white/25" aria-hidden />
            {outcome.isDraw ? (
              <Handshake className="relative h-11 w-11" strokeWidth={1.7} />
            ) : (
              <Crown className="relative h-12 w-12" strokeWidth={1.8} />
            )}
          </motion.div>

          <p className="eyebrow mt-6 text-gold-200/70">
            {outcome.isDraw ? "Skor akhir imbang" : "Pemenang malam ini"}
          </p>
          <h1
            className="mx-auto mt-2 max-w-3xl text-balance font-display text-4xl font-extrabold leading-[1.04] tracking-tight text-white sm:text-5xl lg:text-6xl"
            data-testid="winner-title"
          >
            {outcome.isDraw ? (
              <>
                Seri<span className="gold-text">!</span>
              </>
            ) : (
              <>
                <span className="gold-text text-shadow-gold">{outcome.winnerName}</span> menang!
              </>
            )}
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-400">
            {outcome.isDraw
              ? `Kedua tim menyelesaikan ${game.totalRounds} ronde dengan skor yang sama. Tidak ada yang kalah malam ini.`
              : `Skor akhir ${formatPoints(outcome.winnerScore)} — ${formatPoints(outcome.loserScore)} setelah ${game.totalRounds} ronde yang seru.`}
          </p>

          <div className="mx-auto mt-8 grid max-w-3xl gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
            <FinalScoreCard game={game} side="A" winner={winnerSide === "A"} />
            <div className="hidden flex-col items-center gap-1 px-2 sm:flex">
              <span className="font-display text-xs font-bold uppercase tracking-[0.28em] text-slate-500">
                vs
              </span>
            </div>
            <FinalScoreCard game={game} side="B" winner={winnerSide === "B"} />
          </div>

          <div className="mx-auto mt-8 flex max-w-3xl flex-wrap items-center justify-center gap-x-7 gap-y-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-blue-300" />
              {formatDateTime(game.finishedAt ?? game.updatedAt)}
            </span>
            <span className="inline-flex items-center gap-2">
              <Clock className="h-4 w-4 text-blue-300" />
              Durasi {formatDuration(durationMs)}
            </span>
            <span className="inline-flex items-center gap-2">
              <ListChecks className="h-4 w-4 text-blue-300" />
              {game.totalRounds} ronde dimainkan
            </span>
          </div>

          <div className="mt-8 flex flex-col justify-center gap-2.5 sm:flex-row">
            <Link
              href={`/game/setup?rematch=${game.id}`}
              className={cn(buttonVariants({ variant: "gold", size: "lg" }))}
              data-testid="play-again"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </Link>
            <Link
              href="/dashboard"
              className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
              data-testid="return-dashboard"
            >
              <Home className="h-4 w-4" />
              Return to Dashboard
            </Link>
          </div>
        </div>
      </motion.section>

      <section className="mt-4">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">Rincian skor</p>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">Skor per Ronde</h2>
          </div>
          <Badge variant="outline">
            <CalendarDays className="h-3 w-3" />
            {sortedRounds.length} ronde tercatat
          </Badge>
        </div>

        <div className="surface overflow-hidden">
          <div className="hidden grid-cols-[70px_minmax(0,1fr)_190px_110px] gap-3 border-b border-white/[0.07] px-5 py-3 text-[0.62rem] font-bold uppercase tracking-[0.16em] text-slate-500 sm:grid">
            <span>Ronde</span>
            <span>Pertanyaan</span>
            <span>Pemenang Ronde</span>
            <span className="text-right">Poin</span>
          </div>
          <div className="divide-y divide-white/[0.06]">
            {sortedRounds.map((round) => (
              <RoundResultRow key={round.id} round={round} game={game} />
            ))}
          </div>
        </div>
      </section>

      <section className="mt-8" data-testid="discovered-answers">
        <div className="mb-4">
          <p className="eyebrow">Jawaban ditemukan</p>
          <h2 className="mt-1 font-display text-2xl font-bold text-white">Riwayat Jawaban</h2>
        </div>
        <div className="space-y-4">
          {sortedRounds.map((round) => {
            const revealed = new Set(round.revealedAnswerIds);
            const found = round.answerSnapshots
              .filter((answer) => revealed.has(answer.id))
              .sort((a, b) => a.displayOrder - b.displayOrder);
            return (
              <article key={`${round.id}-answers`} className="surface p-4 sm:p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                  Ronde {round.roundNumber}
                </p>
                <p className="mt-1 text-sm text-slate-200">{round.questionSnapshot.questionText}</p>
                {found.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500">Tidak ada jawaban yang terbuka pada ronde ini.</p>
                ) : (
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                    {found.map((answer) => (
                      <li
                        key={answer.id}
                        className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                      >
                        <span className="truncate text-sm text-white">{answer.answerText}</span>
                        <span className="font-display text-sm font-bold text-gold-200">{answer.points}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <p>
          {outcome.isDraw
            ? `Total poin yang dibagikan: ${formatPoints(game.teamAScore + game.teamBScore)}`
            : `${outcome.winnerName} mengumpulkan ${formatPoints(outcome.winnerScore)} poin dari ${game.totalRounds} ronde.`}
        </p>
        <div className="flex items-center gap-3">
          <Link href="/history" className="inline-flex items-center gap-1.5 text-blue-300 hover:text-blue-200">
            <History className="h-3.5 w-3.5" />
            Riwayat Permainan
          </Link>
        </div>
      </div>
    </div>
  );
}

function FinalScoreCard({
  game,
  side,
  winner,
}: {
  game: GameRecord;
  side: "A" | "B";
  winner: boolean;
}) {
  const isA = side === "A";
  const name = isA ? game.teamAName : game.teamBName;
  const score = isA ? game.teamAScore : game.teamBScore;

  return (
    <div
      className={cn(
        "relative flex min-w-0 items-center justify-between gap-3 rounded-2xl border px-4 py-4 text-left sm:px-5",
        isA
          ? winner
            ? "border-blue-300/60 bg-blue-500/[0.15] shadow-glow"
            : "border-blue-400/20 bg-blue-500/[0.06]"
          : winner
            ? "border-gold-300/60 bg-gold-400/[0.12] shadow-glow-gold"
            : "border-gold-300/20 bg-gold-400/[0.05]",
      )}
      data-testid={`final-score-team-${side.toLowerCase()}`}
    >
      <div className="min-w-0">
        <p
          className={cn(
            "text-[0.62rem] font-bold uppercase tracking-[0.18em]",
            isA ? "text-blue-200/70" : "text-gold-200/70",
          )}
        >
          {winner ? "Pemenang" : "Tim"}
        </p>
        <p className="mt-1 truncate font-display text-lg font-semibold text-white">{name}</p>
      </div>
      <AnimatedNumber
        value={score}
        duration={0.9}
        className={cn(
          "score-digit shrink-0 font-display text-4xl font-extrabold sm:text-5xl",
          winner ? "gold-text" : "text-white",
        )}
      />
    </div>
  );
}

function RoundResultRow({ round, game }: { round: GameRoundRecord; game: GameRecord }) {
  const winnerName = getTeamNameFromRecord(game, round.winnerTeamId);
  const winnerIsA = round.winnerTeamId === TEAM_A_ID;

  return (
    <div
      className="grid grid-cols-[52px_minmax(0,1fr)_auto] items-start gap-3 px-4 py-4 sm:grid-cols-[70px_minmax(0,1fr)_190px_110px] sm:items-center sm:px-5"
      data-testid={`round-row-${round.roundNumber}`}
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] font-display text-xs font-bold text-slate-300">
        {String(round.roundNumber).padStart(2, "0")}
      </span>
      <div className="min-w-0">
        <p className="text-sm leading-snug text-slate-200">
          {round.questionSnapshot.questionText}
        </p>
        <p className="mt-1 text-xs text-slate-500 sm:hidden">
          {round.winnerTeamId ? `${winnerName} memenangkan ronde` : "Ronde selesai"}
        </p>
      </div>
      <div className="hidden min-w-0 items-center gap-2 sm:flex">
        <span
          className={cn(
            "h-2 w-2 shrink-0 rounded-full",
            winnerIsA ? "bg-blue-400" : "bg-gold-300",
          )}
          aria-hidden
        />
        <span className="truncate text-sm font-medium text-slate-200">{winnerName}</span>
      </div>
      <div className="text-right">
        <span className="font-display text-lg font-extrabold text-gold-200">
          +{round.roundPoints}
        </span>
        <span className="mt-0.5 block text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-slate-500 sm:hidden">
          poin
        </span>
      </div>
    </div>
  );
}
