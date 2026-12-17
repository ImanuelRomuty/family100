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
        className="max-w-md border-blue-300/20 p-6"
        onEscapeKeyDown={(event) => event.preventDefault()}
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        data-testid="paused-overlay"
      >
        <DialogHeader>
          <span className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-300/25 bg-blue-500/15 text-blue-100">
            <Pause className="h-6 w-6" />
          </span>
          <DialogTitle>Permainan Dijeda</DialogTitle>
          <DialogDescription>
            {game
              ? `Ronde ${game.currentRound} dari ${game.totalRounds}. Semua jawaban, strike, dan skor tetap tersimpan. Lanjutkan saat semua orang sudah siap.`
              : "Semua jawaban, strike, dan skor tetap tersimpan."}
          </DialogDescription>
        </DialogHeader>

        {game ? (
          <div className="grid grid-cols-2 gap-2.5">
            {game.teams.map((team) => (
              <div key={team.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="truncate text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-slate-500">
                  {getTeamName(game, team.id)}
                </p>
                <p className="score-digit mt-1 font-display text-2xl font-extrabold text-white">
                  {formatPoints(team.score)}
                </p>
              </div>
            ))}
          </div>
        ) : null}

        <DialogFooter>
          {readOnly ? (
            <p className="w-full text-center text-sm text-slate-400">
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
