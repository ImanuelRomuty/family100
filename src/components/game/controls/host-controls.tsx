"use client";

import { ArrowLeftRight, Swords, Undo2, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useSoundEffect } from "@/lib/sounds";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/stores/game-store";
import type { GameState } from "@/types";

interface HostControlsProps {
  game: GameState;
  busy: boolean;
  undoCount: number;
  className?: string;
}

export function HostControls({ game, busy, undoCount, className }: HostControlsProps) {
  const addStrike = useGameStore((state) => state.addStrike);
  const startSteal = useGameStore((state) => state.startSteal);
  const switchTeam = useGameStore((state) => state.switchTeam);
  const undoLastAction = useGameStore((state) => state.undoLastAction);
  const play = useSoundEffect();

  const isMainPlay = game.gameStatus === "MAIN_PLAY";
  const canAddStrike = isMainPlay && game.strikes < 3 && !busy;
  const canStartSteal = isMainPlay && game.strikes >= 3 && game.stealStatus === "none" && !busy;
  const canSwitch = isMainPlay && !busy;
  const canUndo = undoCount > 0 && !busy && game.gameStatus !== "PAUSED";

  async function handleAddStrike() {
    if (busy) return;
    const result = await addStrike();
    if (!result.ok) {
      toast.error("Strike tidak ditambahkan", { description: result.error.message });
      return;
    }
    play("strike");
  }

  async function handleStartSteal() {
    if (busy) return;
    const result = await startSteal();
    if (!result.ok) {
      toast.error("Steal belum bisa dimulai", { description: result.error.message });
      return;
    }
    toast("Kesempatan steal dimulai", {
      description: "Tim lawan mendapat satu kesempatan menjawab.",
    });
  }

  async function handleSwitchTeam() {
    if (busy) return;
    const result = await switchTeam();
    if (!result.ok) {
      toast.error("Giliran tidak dapat dialihkan", { description: result.error.message });
      return;
    }
    const team = result.state.teams.find((item) => item.id === result.state.activeTeamId);
    toast("Giliran dialihkan", { description: `Sekarang giliran ${team?.name ?? "tim lain"}.` });
  }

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

  return (
    <section
      className={cn("surface-raised p-3.5", className)}
      aria-label="Kontrol host"
    >
      <p className="eyebrow text-blue-200/70">Kontrol Host</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="destructive-outline"
          size="sm"
          disabled={!canAddStrike}
          onClick={handleAddStrike}
          title={isMainPlay ? "Tambah satu strike tanpa menunggu input" : "Hanya tersedia saat Main Play"}
          data-testid="add-strike"
        >
          <XCircle className="h-3.5 w-3.5" />
          Tambah Strike
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!canSwitch}
          onClick={handleSwitchTeam}
          title={isMainPlay ? "Alihkan giliran ke tim lawan" : "Hanya tersedia saat Main Play"}
          data-testid="switch-team"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          Alihkan Tim
        </Button>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-2 w-full"
        disabled={!canStartSteal}
        onClick={() => {
          void handleStartSteal();
        }}
        data-testid="start-steal"
      >
        <Swords className="h-3.5 w-3.5" />
        Mulai Steal
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="mt-2 w-full justify-between text-slate-300"
        disabled={!canUndo}
        onClick={handleUndo}
        data-testid="host-undo"
      >
        <span className="inline-flex items-center gap-2">
          <Undo2 className="h-3.5 w-3.5" />
          Undo Aksi Terakhir
        </span>
        <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[0.65rem] font-bold text-slate-400">
          {undoCount}
        </span>
      </Button>
    </section>
  );
}
