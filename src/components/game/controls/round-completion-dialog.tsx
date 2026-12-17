"use client";

import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Medal,
  Trophy,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";

import { AnimatedNumber } from "@/components/shared/animated-number";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getTeam } from "@/engine/game-rules";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/stores/game-store";
import { TEAM_A_ID, type GameState, type RoundCompletionReason } from "@/types";

interface RoundCompletionDialogProps {
  game: GameState;
  busy: boolean;
  undoCount: number;
  readOnly?: boolean;
}

function reasonCopy(reason: RoundCompletionReason | null, winnerName: string): string {
  switch (reason) {
    case "steal_success":
      return `${winnerName} memanfaatkan kesempatan steal dengan sempurna.`;
    case "steal_failed":
      return `Kesempatan steal gagal. Seluruh poin ronde menjadi milik ${winnerName}.`;
    case "manual_faceoff_winner":
      return `${winnerName} ditetapkan sebagai pemenang ronde oleh host.`;
    case "all_answers_revealed":
    default:
      return `Semua jawaban berhasil ditemukan. ${winnerName} menguasai ronde ini.`;
  }
}

export function RoundCompletionDialog({
  game,
  busy,
  undoCount,
  readOnly = false,
}: RoundCompletionDialogProps) {
  const awardRoundPoints = useGameStore((state) => state.awardRoundPoints);
  const nextRound = useGameStore((state) => state.nextRound);
  const undoLastAction = useGameStore((state) => state.undoLastAction);
  const [acting, setActing] = useState<"award" | "next" | "undo" | null>(null);

  if (game.gameStatus !== "ROUND_COMPLETED") return null;

  const winner = getTeam(game, game.roundWinnerId);
  const winnerName = winner?.name ?? "Tim";
  const winnerIsA = winner?.id === TEAM_A_ID;
  const teamA = game.teams[0];
  const teamB = game.teams[1];
  const isFinalRound = game.currentRound >= game.totalRounds;
  const disabled = busy || acting !== null;

  async function handleAward() {
    if (disabled) return;
    setActing("award");
    const result = await awardRoundPoints();
    setActing(null);
    if (!result.ok) {
      toast.error("Poin belum bisa dibagikan", { description: result.error.message });
    }
  }

  async function handleNext() {
    if (disabled) return;
    setActing("next");
    const result = await nextRound();
    setActing(null);
    if (!result.ok) {
      toast.error("Belum bisa melanjutkan", { description: result.error.message });
    }
  }

  async function handleUndo() {
    if (disabled) return;
    setActing("undo");
    const result = await undoLastAction();
    setActing(null);
    if (!result.ok) {
      toast.error("Undo gagal", { description: result.error.message });
    } else {
      toast.success("Aksi terakhir dibatalkan");
    }
  }

  return (
    <Dialog open onOpenChange={() => undefined}>
      <DialogContent
        hideClose
        className="max-w-xl overflow-hidden p-5 sm:p-6"
        onEscapeKeyDown={(event) => event.preventDefault()}
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        data-testid="round-complete-dialog"
      >
        <DialogHeader className="relative">
          <div className="mb-1 flex items-center gap-2">
            <Trophy className="h-5 w-5 text-signal" />
            <div>
              <p className="eyebrow">Ronde {game.currentRound} selesai</p>
              <DialogTitle className="mt-0.5">
                {isFinalRound ? "Ronde terakhir usai!" : "Ronde selesai!"}
              </DialogTitle>
            </div>
          </div>
          <DialogDescription>{reasonCopy(game.roundCompletionReason, winnerName)}</DialogDescription>
        </DialogHeader>

        <div className="relative rounded-lg border border-border bg-ink-950 p-4 text-center">
          <p className="eyebrow">Pemenang Ronde</p>
          <p
            className="mt-1.5 font-display text-3xl font-extrabold leading-tight text-paper sm:text-4xl"
            data-testid="round-winner-name"
          >
            <span className={winnerIsA ? "text-teamA" : "text-teamB"}>{winnerName}</span>
          </p>
          {game.roundCompletionReason === "steal_success" ? (
            <p className="mt-2 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-signal">
              Steal berhasil
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-md border border-border bg-ink-950 p-3">
            <p className="eyebrow">Poin Ronde</p>
            <AnimatedNumber
              value={game.roundPoints}
              className="score-digit text-signal mt-1 block font-display text-3xl font-extrabold"
            />
          </div>
          <div className="rounded-md border border-border bg-ink-950 p-3">
            <p className="eyebrow">
              {game.roundAwarded ? "Skor Setelah Ronde" : "Skor Saat Ini"}
            </p>
            <div className="mt-2 space-y-1">
              {[teamA, teamB].map((team) => {
                if (!team) return null;
                return (
                  <div key={team.id} className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={cn(
                        "truncate font-medium",
                        team.id === teamA?.id ? "text-teamA" : "text-teamB",
                      )}
                    >
                      {team.name}
                    </span>
                    <span
                      className={cn(
                        "score-digit font-display font-bold",
                        team.id === winner?.id ? "text-paper" : "text-paper/80",
                      )}
                    >
                      {team.score}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {game.roundAwarded ? (
          <div className="flex items-start gap-2.5 rounded-md border border-signal/40 bg-signal/10 p-3 text-xs leading-relaxed text-paper">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Poin sudah ditambahkan ke skor {winnerName}. Skor tim tidak akan ditambah lagi untuk
              ronde ini.
            </p>
          </div>
        ) : (
          <div className="rounded-md border border-border bg-ink-950 p-3 text-xs leading-relaxed text-muted-foreground">
            Skor tim belum berubah. Konfirmasi hasil ronde untuk memindahkan{" "}
            <span className="font-semibold text-signal">{game.roundPoints} poin</span> ke skor{" "}
            {winnerName}. Setelah dikonfirmasi, poin tidak dapat diberikan dua kali.
          </div>
        )}

        <DialogFooter className="items-center sm:justify-between">
          {readOnly ? (
            <p className="w-full text-center text-sm text-muted-foreground">
              Menunggu juri mengonfirmasi hasil ronde.
            </p>
          ) : !game.roundAwarded ? (
            <Button
              type="button"
              variant="gold"
              className="w-full sm:w-auto"
              disabled={disabled}
              onClick={handleAward}
              data-testid="confirm-round"
            >
              <Medal className="h-4 w-4" />
              {acting === "award" ? "Membagikan poin..." : "Konfirmasi Hasil Ronde"}
            </Button>
          ) : (
            <Button
              type="button"
              variant="gold"
              className="w-full sm:w-auto"
              disabled={disabled}
              onClick={handleNext}
              data-testid="next-round"
            >
              {acting === "next"
                ? "Menyiapkan..."
                : isFinalRound
                  ? "Lihat Hasil Permainan"
                  : `Lanjut ke Ronde ${game.currentRound + 1}`}
              {isFinalRound ? <Trophy className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
            </Button>
          )}

          {readOnly ? null : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled || undoCount === 0}
              onClick={handleUndo}
              data-testid="dialog-undo"
            >
              <Undo2 className="h-3.5 w-3.5" />
              {acting === "undo" ? "Membatalkan..." : "Undo Aksi Terakhir"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
