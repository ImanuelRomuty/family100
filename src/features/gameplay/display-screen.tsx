"use client";

import { useEffect, useMemo } from "react";
import { Maximize, MonitorOff } from "lucide-react";

import { RoundCompletionDialog } from "@/components/game/controls/round-completion-dialog";
import { PausedOverlay } from "@/components/game/controls/paused-overlay";
import { RoundTransitionOverlay } from "@/components/game/controls/round-transition-overlay";
import { QuestionBoard } from "@/components/game/question-board/question-board";
import { AnswerBoard } from "@/components/game/question-board/answer-board";
import { Scoreboard } from "@/components/game/scoreboard/scoreboard";
import { StrikeIndicator } from "@/components/game/strike/strike-indicator";
import { TurnIndicator } from "@/components/game/turn-indicator";
import { AnimatedNumber } from "@/components/shared/animated-number";
import { Logo } from "@/components/shared/logo";
import { SoundToggle } from "@/components/shared/sound-toggle";
import { Button } from "@/components/ui/button";
import { useGameSync } from "@/hooks/use-game-sync";
import { gameDisplayPath } from "@/lib/game-routes";
import { cacheCurrentRouteForOffline } from "@/lib/offline";
import { toDisplayGameState, toPublicGameView, publicViewLeaksSecrets } from "@/lib/public-game-view";
import { useGameStore } from "@/stores/game-store";

interface DisplayScreenProps {
  gameId: string;
}

export function DisplayScreen({ gameId }: DisplayScreenProps) {
  const game = useGameStore((state) => state.game);
  const error = useGameStore((state) => state.error);
  const hydrateGame = useGameStore((state) => state.hydrateGame);
  const { judgeConnected } = useGameSync(gameId, "display");

  const currentGame = game && game.gameId === gameId ? game : null;
  const publicView = useMemo(
    () => (currentGame ? toPublicGameView(currentGame) : null),
    [currentGame],
  );
  const displayGame = useMemo(
    () => (currentGame ? toDisplayGameState(currentGame) : null),
    [currentGame],
  );

  useEffect(() => {
    void hydrateGame(gameId, { role: "display" });
  }, [gameId, hydrateGame]);

  useEffect(() => {
    if (!currentGame) return;
    void cacheCurrentRouteForOffline(gameDisplayPath(gameId));
  }, [currentGame, gameId]);

  useEffect(() => {
    if (!currentGame || !publicView) return;
    const leaks = publicViewLeaksSecrets(publicView, currentGame);
    if (leaks.length > 0) {
      console.error("[Family100] Public Display menahan data privat:", leaks);
    }
  }, [currentGame, publicView]);

  async function enterFullscreen() {
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      // Fullscreen requires a user gesture and may be blocked by the browser.
    }
  }

  if (!currentGame || !displayGame || !publicView) {
    if (error) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-navy-950 px-6 text-center">
          <div className="surface max-w-lg p-8">
            <MonitorOff className="mx-auto h-8 w-8 text-gold-200" />
            <h1 className="mt-4 font-display text-2xl font-bold text-white">Public Display belum siap</h1>
            <p className="mt-2 text-sm text-slate-400">{error}</p>
          </div>
        </div>
      );
    }
    return (
      <div className="flex min-h-dvh items-center justify-center bg-navy-950 text-slate-400">
        Menyiapkan Public Display...
      </div>
    );
  }

  if (currentGame.gameStatus === "GAME_COMPLETED") {
    const teamA = displayGame.teams[0];
    const teamB = displayGame.teams[1];
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-navy-950 px-8 text-center" data-testid="public-display">
        <Logo href={null} subtitle="Game Show" />
        <h1 className="mt-8 font-display text-4xl font-extrabold text-white sm:text-6xl">Permainan Selesai</h1>
        <p className="mt-6 font-display text-3xl text-gold-200">
          {teamA?.name} {teamA?.score} — {teamB?.score} {teamB?.name}
        </p>
      </div>
    );
  }

  if (currentGame.gameStatus === "READY" || currentGame.gameStatus === "SETUP") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-navy-950 px-8 text-center">
        <Logo href={null} subtitle="Game Show" />
        <h1 className="mt-8 font-display text-4xl font-extrabold text-white sm:text-6xl">Family 100</h1>
        <p className="mt-4 text-lg text-slate-300">
          {displayGame.teams[0]?.name} vs {displayGame.teams[1]?.name}
        </p>
        <p className="mt-6 text-sm uppercase tracking-[0.2em] text-gold-200/80">
          Menunggu juri memulai ronde
        </p>
      </div>
    );
  }

  const isFaceOff = displayGame.gameStatus === "FACE_OFF";

  return (
    <div
      className="relative flex min-h-dvh flex-col overflow-hidden bg-navy-950"
      data-testid="public-display"
    >
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_50%_at_50%_-10%,rgba(37,99,235,0.32),transparent_65%)]" />
      </div>

      <header className="relative z-10 flex items-center gap-4 border-b border-white/[0.07] px-5 py-4">
        <div>
          <p className="font-display text-[0.7rem] font-bold uppercase tracking-[0.28em] text-gold-200/80">
            Family 100
          </p>
          <p className="text-xs text-slate-400">
            Ronde {publicView.currentRound} dari {publicView.totalRounds}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span
            className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-slate-500"
            data-testid="display-sync-status"
          >
            {judgeConnected ? "Sinkron dengan juri" : "Menunggu Judge Panel"}
          </span>
          <SoundToggle />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void enterFullscreen();
            }}
            data-testid="display-fullscreen"
          >
            <Maximize className="h-4 w-4" />
            Fullscreen
          </Button>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 flex-col gap-4 p-4 sm:p-6">
        <Scoreboard game={displayGame} variant="display" />
        <TurnIndicator game={displayGame} />
        <section className="stage-panel flex min-h-0 flex-1 flex-col" aria-label="Papan publik">
          <QuestionBoard
            question={displayGame.currentQuestion}
            revealedCount={publicView.revealedCount}
            answerCount={publicView.answerCount}
            currentRound={publicView.currentRound}
            totalRounds={publicView.totalRounds}
          />
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 sm:px-6">
            <AnswerBoard
              answers={displayGame.answers}
              revealedAnswerIds={displayGame.revealedAnswerIds}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] px-5 py-4">
            <StrikeIndicator strikes={publicView.strikes} muted={isFaceOff} />
            <div className="text-right" data-testid="round-points">
              <p className="eyebrow text-gold-200/70">Poin Ronde</p>
              <AnimatedNumber
                value={publicView.roundPoints}
                className="score-digit gold-text block font-display text-4xl font-extrabold leading-tight"
              />
            </div>
          </div>
        </section>
      </main>

      <RoundCompletionDialog
        game={displayGame}
        busy={false}
        undoCount={0}
        readOnly
      />
      <PausedOverlay
        open={displayGame.gameStatus === "PAUSED"}
        game={displayGame}
        busy={false}
        readOnly
        onResume={() => undefined}
      />
      <RoundTransitionOverlay round={null} />
    </div>
  );
}
