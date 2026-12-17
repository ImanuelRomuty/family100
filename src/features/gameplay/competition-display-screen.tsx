"use client";

import { useEffect, useMemo } from "react";
import { Maximize, MonitorOff } from "lucide-react";

import { AnimatedNumber } from "@/components/shared/animated-number";
import { Logo } from "@/components/shared/logo";
import { SoundToggle } from "@/components/shared/sound-toggle";
import { Button } from "@/components/ui/button";
import { useCompetitionSync } from "@/hooks/use-competition-sync";
import { COMPETITION_STATUS_LABELS } from "@/lib/game-labels";
import { gameDisplayPath } from "@/lib/game-routes";
import { cacheCurrentRouteForOffline } from "@/lib/offline";
import { toPublicCompetitionView } from "@/lib/public-competition-view";
import { cn } from "@/lib/utils";
import { useCompetitionStore } from "@/stores/competition-store";
import type { ValidationStatus } from "@/types";

const VALIDATION_LABELS: Record<ValidationStatus | "HIDDEN", string> = {
  PENDING: "Menunggu validasi",
  ACCEPTED: "Diterima",
  REJECTED: "Ditolak",
  DUPLICATE: "Duplikat",
  HIDDEN: "—",
};

interface CompetitionDisplayScreenProps {
  gameId: string;
}

export function CompetitionDisplayScreen({ gameId }: CompetitionDisplayScreenProps) {
  const game = useCompetitionStore((state) => state.game);
  const error = useCompetitionStore((state) => state.error);
  const hydrateGame = useCompetitionStore((state) => state.hydrateGame);
  const { judgeConnected } = useCompetitionSync(gameId, "display");

  const current = game && game.gameId === gameId ? game : null;
  const view = useMemo(() => (current ? toPublicCompetitionView(current) : null), [current]);

  useEffect(() => {
    void hydrateGame(gameId, { role: "display" });
  }, [gameId, hydrateGame]);

  useEffect(() => {
    if (!current) return;
    void cacheCurrentRouteForOffline(gameDisplayPath(gameId));
  }, [current, gameId]);

  async function enterFullscreen() {
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      // blocked without user gesture
    }
  }

  if (!current || !view) {
    if (error) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-ink-950 px-6 text-center">
          <div className="surface max-w-lg p-8">
            <MonitorOff className="mx-auto h-8 w-8 text-gold-200" />
            <h1 className="mt-4 font-display text-2xl font-bold text-paper">Public Display belum siap</h1>
            <p className="mt-2 text-sm text-muted-foreground">{error}</p>
          </div>
        </div>
      );
    }
    return (
      <div className="flex min-h-dvh items-center justify-center bg-ink-950 text-muted-foreground">
        Menyiapkan Public Display kompetisi...
      </div>
    );
  }

  if (view.gameStatus === "GAME_COMPLETED" && view.winnerAnnouncement) {
    return (
      <div
        className="flex min-h-dvh flex-col items-center justify-center bg-ink-950 px-8 text-center"
        data-testid="competition-public-display"
      >
        <Logo href={null} subtitle="Public Display" />
        <h1 className="mt-8 font-display text-4xl font-extrabold text-paper sm:text-6xl">Kompetisi Selesai</h1>
        <p className="mt-6 font-display text-2xl text-signal sm:text-4xl">{view.winnerAnnouncement}</p>
        <ol className="mt-10 w-full max-w-xl space-y-2 text-left">
          {view.leaderboard.map((team, index) => (
            <li key={team.id} className="surface flex items-center justify-between px-5 py-3">
              <span className="font-display text-lg text-paper">
                {index + 1}. {team.name}
              </span>
              <span className="score-digit font-display text-xl font-extrabold text-signal">{team.score}</span>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  if (view.gameStatus === "SETUP" || view.gameStatus === "READY") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-ink-950 px-8 text-center" data-testid="competition-public-display">
        <Logo href={null} subtitle="Public Display" />
        <h1 className="mt-8 font-display text-4xl font-extrabold text-paper sm:text-6xl">{view.name}</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          {view.teams.length} tim · Babak {view.currentRoundNumber}
        </p>
        <p className="mt-6 text-sm uppercase tracking-[0.12em] text-signal">Menunggu juri memulai</p>
      </div>
    );
  }

  const statusLabel = COMPETITION_STATUS_LABELS[view.gameStatus];
  const showQuestion = Boolean(view.questionText);

  return (
    <div
      className="relative flex min-h-dvh flex-col overflow-hidden bg-ink-950"
      data-testid="competition-public-display"
    >
      <header className="relative z-10 flex flex-wrap items-center gap-4 border-b border-border px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="font-display text-lg font-bold text-paper sm:text-2xl truncate">{view.name}</p>
          <p className="text-sm text-muted-foreground">
            Babak {view.currentRoundNumber} · {statusLabel}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {judgeConnected ? "Sinkron dengan juri" : "Menunggu Panel Juri"}
          </span>
          <SoundToggle />
          <Button type="button" variant="outline" size="sm" onClick={() => void enterFullscreen()} data-testid="display-fullscreen">
            <Maximize className="h-4 w-4" />
            Fullscreen
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1680px] flex-1 flex-col gap-4 p-4 sm:p-6">
        <section className="surface flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div>
            <p className="eyebrow text-muted-foreground">Papan Skor</p>
            <ul className="mt-2 flex flex-wrap gap-3">
              {view.leaderboard.map((team) => (
                <li
                  key={team.id}
                  className={cn(
                    "rounded-md border px-3 py-2 text-center",
                    team.id === view.activeTeamId ? "border-signal bg-signal/10" : "border-border",
                  )}
                >
                  <p className="text-xs text-muted-foreground truncate max-w-[120px]">{team.name}</p>
                  <AnimatedNumber
                    value={team.score}
                    className="score-digit font-display text-2xl font-extrabold text-signal"
                  />
                </li>
              ))}
            </ul>
          </div>
          {view.questionTotalPoints !== null ? (
            <div className="text-right">
              <p className="eyebrow text-signal">Poin Pertanyaan</p>
              <AnimatedNumber
                value={view.questionTotalPoints}
                className="score-digit font-display text-5xl font-extrabold text-signal"
              />
            </div>
          ) : null}
        </section>

        {view.tieBreakerActive && view.tieBreakerQuestion ? (
          <section className="stage-panel p-6 text-center">
            <p className="eyebrow text-gold-200">Babak Rebutan</p>
            <p className="mt-3 font-display text-3xl font-bold text-paper sm:text-4xl">{view.tieBreakerQuestion}</p>
          </section>
        ) : null}

        {showQuestion && !view.tieBreakerActive ? (
          <section className="stage-panel p-6 sm:p-8">
            {view.activeTeamName ? (
              <p className="eyebrow text-signal">{view.activeTeamName}</p>
            ) : null}
            {view.categoryName ? (
              <p className="mt-1 text-sm text-muted-foreground">{view.categoryName}</p>
            ) : null}
            <h2 className="mt-4 font-display text-3xl font-extrabold leading-tight text-paper sm:text-5xl">
              {view.questionText}
            </h2>
            {view.activeMemberName ? (
              <p className="mt-4 text-lg text-muted-foreground">Giliran: {view.activeMemberName}</p>
            ) : null}
          </section>
        ) : null}

        {view.memberAnswers.length > 0 ? (
          <section className="surface p-5 sm:p-6">
            <p className="eyebrow mb-4">Jawaban Anggota</p>
            <ul className="space-y-3">
              {view.memberAnswers.map((answer) => (
                <li
                  key={answer.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-ink-950 px-4 py-3"
                >
                  <div>
                    <p className="text-xs text-muted-foreground">{answer.memberName}</p>
                    <p className="font-display text-xl font-semibold text-paper">{answer.submittedAnswer}</p>
                    {answer.matchedAnswerText ? (
                      <p className="text-sm text-signal">→ {answer.matchedAnswerText}</p>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <p className="text-xs uppercase tracking-wider text-muted-foreground">
                      {VALIDATION_LABELS[answer.validationStatus]}
                    </p>
                    {answer.awardedPoints !== null && answer.awardedPoints > 0 ? (
                      <p className="score-digit font-display text-2xl font-extrabold text-signal">
                        +{answer.awardedPoints}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {view.answerKey.length > 0 ? (
          <section className="surface p-5 sm:p-6">
            <p className="eyebrow mb-4">Kunci Jawaban</p>
            <ol className="grid gap-2 sm:grid-cols-2">
              {view.answerKey.map((slot, index) => (
                <li
                  key={slot.displayOrder}
                  className={cn(
                    "rounded-md border px-4 py-3",
                    slot.revealed ? "border-signal/40 bg-signal/5" : "border-border bg-ink-950",
                  )}
                >
                  <span className="text-muted-foreground">{index + 1}. </span>
                  {slot.revealed && slot.answerText ? (
                    <span className="font-display text-lg font-semibold text-paper">
                      {slot.answerText}{" "}
                      <span className="text-signal">({slot.points})</span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Belum dibuka</span>
                  )}
                </li>
              ))}
            </ol>
          </section>
        ) : null}
      </main>

      {view.gameStatus === "PAUSED" ? (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-ink-950/80 backdrop-blur-sm">
          <p className="font-display text-3xl font-bold text-paper">Dijeda</p>
        </div>
      ) : null}
    </div>
  );
}