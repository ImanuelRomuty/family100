"use client";

import Link from "next/link";
import { Pause, Play } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getTeamName } from "@/engine/game-rules";
import { cn, formatPoints } from "@/lib/utils";
import type { GameState } from "@/types";

interface PausedOverlayProps {
  open: boolean;
  game: GameState | null;
  busy: boolean;
  onResume: () => void;
  readOnly?: boolean;
}

export function PausedOverlay({ open, game, busy, onResume, readOnly = false }: PausedOverlayProps) {
  return (
    <Dialog open={open} onOpenChange={() => undefined}>
      <DialogContent
        hideClose
        className="max-w-md p-6"
        onEscapeKeyDown={(event) => event.preventDefault()}
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        data-testid="paused-overlay"
      >
        <DialogHeader>
          <Pause className="mb-2 h-5 w-5 text-muted-foreground" />
          <DialogTitle>Permainan Dijeda</DialogTitle>
          <DialogDescription>
            {game
              ? `Ronde ${game.currentRound} dari ${game.totalRounds}. Semua jawaban, strike, dan skor tetap tersimpan. Lanjutkan saat semua orang sudah siap.`
              : "Semua jawaban, strike, dan skor tetap tersimpan."}
          </DialogDescription>
        </DialogHeader>

        {game ? (
          <div className="grid grid-cols-2 gap-2.5">
            {game.teams.map((team, index) => (
              <div key={team.id} className="rounded-md border border-border bg-ink-950 p-3">
                <p
                  className={cn(
                    "truncate text-[0.62rem] font-semibold uppercase tracking-[0.14em]",
                    index === 0 ? "text-teamA" : "text-teamB",
                  )}
                >
                  {getTeamName(game, team.id)}
                </p>
                <p
                  className={cn(
                    "score-digit mt-1 font-display text-2xl font-extrabold",
                    index === 0 ? "text-teamA" : "text-teamB",
                  )}
                >
                  {formatPoints(team.score)}
                </p>
              </div>
            ))}
          </div>
        ) : null}

        <DialogFooter>
          {readOnly ? (
            <p className="w-full text-center text-sm text-muted-foreground">
              Menunggu juri melanjutkan permainan.
            </p>
          ) : (
            <>
              <Button
                type="button"
                variant="gold"
                className="w-full"
                disabled={busy}
                onClick={onResume}
                data-testid="resume-game"
              >
                <Play className="h-4 w-4" />
                {busy ? "Melanjutkan..." : "Lanjutkan Permainan"}
              </Button>
              <Link
                href="/dashboard"
                prefetch={false}
                className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "w-full")}
              >
                Kembali ke Dashboard
              </Link>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
