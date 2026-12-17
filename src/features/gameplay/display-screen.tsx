"use client";

import { useEffect, useMemo } from "react";
import { Maximize, MonitorOff } from "lucide-react";

import { RoundCompletionDialog } from "@/components/game/controls/round-completion-dialog";
import { PausedOverlay } from "@/components/game/controls/paused-overlay";
import { RoundTransitionOverlay } from "@/components/game/controls/round-transition-overlay";
import { QuestionBoard } from "@/components/game/question-board/question-board";
import { AnswerBoard } from "@/components/game/question-board/answer-board";
import { Scoreboard } from "@/components/game/scoreboard/scoreboard";
import { StageWash } from "@/components/game/stage-wash";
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
        Menyiapkan Public Display...
      </div>
    );
  }

  if (currentGame.gameStatus === "GAME_COMPLETED") {
    const teamA = displayGame.teams[0];
    const teamB = displayGame.teams[1];
    return (
      <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-ink-950 px-8 text-center" data-testid="public-display">
        <StageWash />
        <Logo href={null} subtitle="Public Display" />
        <h1 className="relative z-10 mt-8 font-display text-4xl font-extrabold text-paper sm:text-6xl">Permainan Selesai</h1>
        <p className="relative z-10 mt-6 font-display text-3xl">
          <span className="text-teamA">
            {teamA?.name} {teamA?.score}
          </span>
          <span className="text-paper"> — </span>
          <span className="text-teamB">
            {teamB?.score} {teamB?.name}
          </span>
        </p>
      </div>
    );
  }

  if (currentGame.gameStatus === "READY" || currentGame.gameStatus === "SETUP") {
    return (
      <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-ink-950 px-8 text-center">
        <StageWash />
        <Logo href={null} subtitle="Public Display" />
        <h1 className="relative z-10 mt-8 font-display text-4xl font-extrabold text-paper sm:text-6xl">Family 100</h1>
        <p className="relative z-10 mt-4 text-lg">
          <span className="text-teamA">{displayGame.teams[0]?.name}</span>
          <span className="text-muted-foreground"> vs </span>
          <span className="text-teamB">{displayGame.teams[1]?.name}</span>
        </p>
        <p className="relative z-10 mt-6 text-sm uppercase tracking-[0.12em] text-signal">
          Menunggu juri memulai ronde
        </p>
      </div>
    );
  }

  const isFaceOff = displayGame.gameStatus === "FACE_OFF";

  return (
    <div
      className="relative flex min-h-dvh flex-col overflow-hidden bg-ink-950"
      data-testid="public-display"
    >
      <StageWash />
      <header className="relative z-10 flex items-center gap-4 border-b border-border px-4 py-2.5 sm:px-5 sm:py-3">
        <div>
          <p className="font-display text-base font-bold uppercase tracking-[0.12em] text-paper sm:text-lg">
            Family 100
          </p>
          <p className="text-sm text-muted-foreground">
            Ronde {publicView.currentRound} dari {publicView.totalRounds}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span
            className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground"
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

      <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-[1680px] flex-1 flex-col gap-3 p-3 sm:gap-3.5 sm:p-5">
        <Scoreboard game={displayGame} variant="display" />
        <TurnIndicator game={displayGame} size="display" />
        <section className="stage-panel flex min-h-0 flex-1 flex-col" aria-label="Papan publik">
          <QuestionBoard
            question={displayGame.currentQuestion}
            revealedCount={publicView.revealedCount}
            answerCount={publicView.answerCount}
            currentRound={publicView.currentRound}
            totalRounds={publicView.totalRounds}
            variant="display"
          />
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3 sm:px-6">
            <AnswerBoard
              answers={displayGame.answers}
              revealedAnswerIds={displayGame.revealedAnswerIds}
              variant="display"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3.5 sm:py-4">
            <StrikeIndicator strikes={publicView.strikes} muted={isFaceOff} size="display" />
            <div className="text-right" data-testid="round-points">
              <p className="eyebrow text-signal">Poin Ronde</p>
              <AnimatedNumber
                value={publicView.roundPoints}
                className="score-digit block font-display text-6xl font-extrabold leading-none text-signal sm:text-7xl"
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
