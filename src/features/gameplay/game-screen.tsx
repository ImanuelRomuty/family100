"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { FaceOffPanel } from "@/components/game/face-off-panel";
import { GameHeader } from "@/components/game/game-header";
import { AnswerInput } from "@/components/game/answer-input/answer-input";
import { HostControls } from "@/components/game/controls/host-controls";
import { PausedOverlay } from "@/components/game/controls/paused-overlay";
import { RoundCompletionDialog } from "@/components/game/controls/round-completion-dialog";
import { RoundTransitionOverlay } from "@/components/game/controls/round-transition-overlay";
import { AnswerKeyPanel } from "@/components/game/judge/answer-key-panel";
import { DecisionLog } from "@/components/game/judge/decision-log";
import { QuestionBoard } from "@/components/game/question-board/question-board";
import { AnswerBoard } from "@/components/game/question-board/answer-board";
import { Scoreboard } from "@/components/game/scoreboard/scoreboard";
import { StrikeIndicator } from "@/components/game/strike/strike-indicator";
import { TurnIndicator } from "@/components/game/turn-indicator";
import { AnimatedNumber } from "@/components/shared/animated-number";
import { Logo } from "@/components/shared/logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { useGameSync } from "@/hooks/use-game-sync";
import { gameJudgePath, gameResultPath, offlineResultPath } from "@/lib/game-routes";
import { cacheCurrentRouteForOffline, fullPageNavigate, isOffline } from "@/lib/offline";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/stores/game-store";

interface GameScreenProps {
  gameId: string;
}

export function GameScreen({ gameId }: GameScreenProps) {
  const router = useRouter();
  const game = useGameStore((state) => state.game);
  const busy = useGameStore((state) => state.busy);
  const error = useGameStore((state) => state.error);
  const activeGameId = useGameStore((state) => state.gameId);
  const actionHistory = useGameStore((state) => state.actionHistory);
  const hydrateGame = useGameStore((state) => state.hydrateGame);
  const pauseGame = useGameStore((state) => state.pauseGame);
  const resumeGame = useGameStore((state) => state.resumeGame);
  const undoLastAction = useGameStore((state) => state.undoLastAction);
  const { displayConnected } = useGameSync(gameId, "judge");

  const currentGame = game && game.gameId === gameId ? game : null;
  const previousRound = useRef<{ gameId: string; round: number } | null>(null);
  const [announceRound, setAnnounceRound] = useState<number | null>(null);

  useEffect(() => {
    void hydrateGame(gameId, { role: "judge" });
  }, [gameId, hydrateGame]);

  useEffect(() => {
    if (currentGame?.gameStatus !== "GAME_COMPLETED") return;
    if (isOffline()) {
      fullPageNavigate(offlineResultPath(gameId));
    } else {
      router.replace(gameResultPath(gameId));
    }
  }, [currentGame?.gameStatus, gameId, router]);

  useEffect(() => {
    if (!currentGame) return;
    void cacheCurrentRouteForOffline(gameJudgePath(gameId));
  }, [currentGame, gameId]);

  useEffect(() => {
    if (!currentGame) {
      previousRound.current = null;
      return;
    }

    const previous = previousRound.current;
    if (
      previous &&
      previous.gameId === currentGame.gameId &&
      currentGame.currentRound > previous.round
    ) {
      setAnnounceRound(currentGame.currentRound);
    }
    previousRound.current = { gameId: currentGame.gameId, round: currentGame.currentRound };
  }, [currentGame]);

  useEffect(() => {
    if (announceRound === null) return;
    const timeout = window.setTimeout(() => setAnnounceRound(null), 1500);
    return () => window.clearTimeout(timeout);
  }, [announceRound]);

  async function handleUndo() {
    if (busy) return;
    const result = await undoLastAction();
    if (!result.ok) {
      toast.error("Undo gagal", { description: result.error.message });
      return;
    }
    toast.success("Aksi terakhir dibatalkan", {
      description: "State permainan kembali ke sebelum aksi tersebut.",
    });
  }

  async function handlePauseToggle() {
    if (!currentGame || busy) return;
    const result =
      currentGame.gameStatus === "PAUSED" ? await resumeGame() : await pauseGame();
    if (!result.ok) {
      toast.error("Permainan belum bisa dijeda", { description: result.error.message });
    }
  }

  if (!currentGame) {
    if (activeGameId === gameId && error) {
      return (
        <GameShellMessage
          title="Permainan tidak dapat dibuka"
          description={
            error ??
            "Data permainan tidak ditemukan di browser ini. Mungkin data browser sudah dihapus."
          }
          onRetry={() => {
            void hydrateGame(gameId);
          }}
        />
      );
    }
    return <GameLoading />;
  }

  if (currentGame.gameStatus === "GAME_COMPLETED") {
    return <GameLoading label="Permainan selesai! Membuka hasil..." />;
  }

  const undoCount = actionHistory.length;
  const isFaceOff = currentGame.gameStatus === "FACE_OFF";
  const revealedCount = currentGame.revealedAnswerIds.length;

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-navy-950 lg:h-dvh">
      <GameBackdrop />

      <GameHeader
        game={currentGame}
        undoCount={undoCount}
        busy={busy}
        displayConnected={displayConnected}
        onUndo={handleUndo}
        onPauseToggle={handlePauseToggle}
      />

      <div
        className="relative z-20 flex items-center justify-between gap-3 border-b border-white/[0.06] bg-navy-950/40 px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-slate-400"
        data-testid="judge-status"
      >
        <span>Judge Panel · privat</span>
        <span className={displayConnected ? "text-emerald-300" : "text-slate-500"}>
          {displayConnected ? "Public Display terhubung" : "Public Display belum dibuka"}
        </span>
      </div>

      <div className="relative z-20 border-b border-white/[0.06] bg-navy-950/55 p-2.5 lg:hidden">
        <Scoreboard game={currentGame} variant="mobile" />
      </div>

      <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 flex-col p-3 sm:p-4">
        <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_350px] xl:grid-cols-[minmax(0,1fr)_390px]">
          <section
            className="stage-panel flex min-h-0 flex-col"
            aria-label="Papan pertanyaan dan jawaban"
          >
            <QuestionBoard
              question={currentGame.currentQuestion}
              revealedCount={revealedCount}
              answerCount={currentGame.answers.length}
              currentRound={currentGame.currentRound}
              totalRounds={currentGame.totalRounds}
            />

            <div className="no-scrollbar relative min-h-0 flex-1 overflow-y-auto px-3 pb-3 sm:px-5 sm:pb-4">
              <AnswerBoard
                answers={currentGame.answers}
                revealedAnswerIds={currentGame.revealedAnswerIds}
              />
            </div>

            <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] bg-navy-950/25 px-4 py-3 sm:px-6">
              <StrikeIndicator
                strikes={currentGame.strikes}
                muted={isFaceOff}
              />
              <div className="text-right" data-testid="round-points">
                <p className="eyebrow text-gold-200/70">Poin Ronde</p>
                <AnimatedNumber
                  value={currentGame.roundPoints}
                  className="score-digit gold-text block font-display text-3xl font-extrabold leading-tight"
                />
              </div>
            </div>
          </section>

          <aside
            className="no-scrollbar flex min-h-0 flex-col gap-3 lg:overflow-y-auto lg:overscroll-contain lg:pr-0.5"
            aria-label="Kontrol permainan"
          >
            <TurnIndicator game={currentGame} />
            <AnswerKeyPanel game={currentGame} />
            <AnswerInput game={currentGame} busy={busy} />
            {isFaceOff ? <FaceOffPanel game={currentGame} busy={busy} /> : null}
            {!isFaceOff ? (
              <HostControls game={currentGame} busy={busy} undoCount={undoCount} />
            ) : null}
            <DecisionLog game={currentGame} />
          </aside>
        </div>
      </main>

      <RoundCompletionDialog
        game={currentGame}
        busy={busy}
        undoCount={undoCount}
      />

      <PausedOverlay
        open={currentGame.gameStatus === "PAUSED"}
        game={currentGame}
        busy={busy}
        onResume={() => {
          void handlePauseToggle();
        }}
      />

      <RoundTransitionOverlay round={announceRound} />
    </div>
  );
}

function GameBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_50%_at_50%_-10%,rgba(37,99,235,0.32),transparent_65%)]" />
      <div className="absolute left-1/2 top-0 h-[420px] w-[1100px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-600/15 blur-[130px]" />
      <div className="absolute -right-24 bottom-[-140px] h-[420px] w-[420px] rounded-full bg-gold-500/[0.07] blur-[130px]" />
      <div className="absolute inset-0 dot-grid opacity-20 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
    </div>
  );
}

function GameLoading({ label = "Menyiapkan panggung..." }: { label?: string }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-navy-950 px-6">
      <div className="flex flex-col items-center gap-6 text-center">
        <div className="relative">
          <div className="absolute -inset-8 rounded-full bg-blue-500/20 blur-2xl" />
          <Logo href={null} compact={false} subtitle="Game Show" className="relative scale-110" />
        </div>
        <div className="space-y-1.5">
          <p className="font-display text-lg font-semibold text-white">{label}</p>
          <p className="text-sm text-slate-500">Memuat state permainan dari penyimpanan lokal...</p>
        </div>
        <div className="flex items-center gap-1.5" aria-hidden>
          {[0, 1, 2].map((index) => (
            <span
              key={index}
              className="h-1.5 w-8 animate-pulse rounded-full bg-gradient-to-r from-blue-500 to-gold-300"
              style={{ animationDelay: `${index * 180}ms` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function GameShellMessage({
  title,
  description,
  onRetry,
}: {
  title: string;
  description: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-navy-950 px-4">
      <div className="surface w-full max-w-md p-7 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-red-400/25 bg-red-500/10 text-red-200">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="font-display text-xl font-semibold text-white">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button type="button" variant="gold" onClick={onRetry}>
            <RotateCcw className="h-4 w-4" />
            Coba Lagi
          </Button>
          <Link href="/dashboard" className={cn(buttonVariants({ variant: "outline" }))}>
            Kembali ke Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
