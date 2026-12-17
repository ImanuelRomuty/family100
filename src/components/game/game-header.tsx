"use client";

import Link from "next/link";
import { LogOut, Monitor, Pause, Play, Undo2 } from "lucide-react";

import { RoundIndicator } from "@/components/game/round-indicator";
import { Scoreboard } from "@/components/game/scoreboard/scoreboard";
import { Logo } from "@/components/shared/logo";
import { SoundToggle } from "@/components/shared/sound-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { canPause } from "@/engine/state-machine";
import { gameDisplayPath, offlineDisplayPath } from "@/lib/game-routes";
import { isOffline } from "@/lib/offline";
import { cn } from "@/lib/utils";
import type { GameState } from "@/types";

interface GameHeaderProps {
  game: GameState;
  undoCount: number;
  busy: boolean;
  displayConnected?: boolean;
  onUndo: () => void;
  onPauseToggle: () => void;
}

export function GameHeader({
  game,
  undoCount,
  busy,
  displayConnected = false,
  onUndo,
  onPauseToggle,
}: GameHeaderProps) {
  function openDisplay() {
    const href = isOffline() ? offlineDisplayPath(game.gameId) : gameDisplayPath(game.gameId);
    window.open(href, `family100-display-${game.gameId}`, "noopener,noreferrer");
  }
  const paused = game.gameStatus === "PAUSED";
  const pausable = paused || canPause(game.gameStatus);

  return (
    <header
      className="relative z-20 flex h-16 shrink-0 items-center gap-2 border-b border-white/[0.07] bg-navy-950/65 px-3 backdrop-blur-xl sm:h-[72px] sm:gap-3 sm:px-4 lg:px-5"
      data-testid="game-header"
    >
      <Logo compact href="/dashboard" prefetch={false} />
      <RoundIndicator
        currentRound={game.currentRound}
        totalRounds={game.totalRounds}
        status={game.gameStatus}
        className="shrink-0"
      />

      <div className="flex min-w-0 flex-1 justify-center">
        <Scoreboard game={game} variant="header" />
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={undoCount > 0 ? `Undo aksi terakhir (${undoCount} tersedia)` : "Tidak ada aksi untuk di-undo"}
          title={undoCount > 0 ? `Undo aksi terakhir (${undoCount} tersedia)` : "Tidak ada aksi untuk di-undo"}
          disabled={busy || undoCount === 0 || paused}
          onClick={onUndo}
          className="relative"
          data-testid="undo-button"
        >
          <Undo2 className="h-4 w-4" />
          {undoCount > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-500 px-1 text-[0.58rem] font-bold leading-none text-white">
              {undoCount > 9 ? "9+" : undoCount}
            </span>
          ) : null}
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={paused ? "Lanjutkan permainan" : "Jeda permainan"}
          title={paused ? "Lanjutkan permainan" : "Jeda permainan"}
          disabled={busy || !pausable}
          onClick={onPauseToggle}
          data-testid="pause-button"
        >
          {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={displayConnected ? "Public Display terhubung" : "Buka Public Display"}
          title={displayConnected ? "Public Display terhubung" : "Buka Public Display di jendela baru"}
          onClick={openDisplay}
          data-testid="open-display"
          className={displayConnected ? "text-emerald-300" : undefined}
        >
          <Monitor className="h-4 w-4" />
        </Button>

        <SoundToggle />

        <Link
          href="/dashboard"
          prefetch={false}
          aria-label="Keluar ke dashboard — permainan tersimpan otomatis"
          title="Keluar ke dashboard — permainan tersimpan otomatis"
          className={cn(buttonVariants({ variant: "ghost", size: "icon" }))}
          data-testid="exit-game"
        >
          <LogOut className="h-4 w-4" />
        </Link>
      </div>
    </header>
  );
}
