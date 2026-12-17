"use client";

import { Swords, Trophy, Zap } from "lucide-react";

import { getFaceOffProgress, getTeamName } from "@/engine/game-rules";
import { cn } from "@/lib/utils";
import type { GameState, TeamId } from "@/types";

interface TurnIndicatorProps {
  game: GameState;
}

interface TurnContent {
  label: string;
  teamId: TeamId | null;
  description: string;
  tone: "blue" | "gold" | "red" | "goldWinner" | "muted";
  icon: "swords" | "zap" | "trophy";
}

function resolveTurn(game: GameState): TurnContent {
  switch (game.gameStatus) {
    case "FACE_OFF": {
      const progress = getFaceOffProgress(game);
      if (progress.bothAttempted && progress.leaderTeamId) {
        return {
          label: "Face Off selesai",
          teamId: progress.leaderTeamId,
          description: "Tim dengan poin tertinggi mendapat giliran Main Play.",
          tone: "blue",
          icon: "swords",
        };
      }
      if (progress.bothAttempted && progress.isTie) {
        return {
          label: "Face Off seri",
          teamId: game.faceOffTeamId,
          description: "Minta jawaban tambahan, atau pilih tim utama secara manual.",
          tone: "gold",
          icon: "swords",
        };
      }
      return {
        label: "Giliran Face Off",
        teamId: game.faceOffTeamId,
        description: "Kedua tim memberi jawaban awal secara bergantian.",
        tone: "blue",
        icon: "swords",
      };
    }
    case "MAIN_PLAY":
      return {
        label: "Giliran Menjawab",
        teamId: game.activeTeamId,
        description: "Tiga strike berarti giliran berakhir dan tim lawan mendapat kesempatan steal.",
        tone: "blue",
        icon: "zap",
      };
    case "STEAL":
      return {
        label: "Kesempatan Steal",
        teamId: game.stealTeamId,
        description: "Satu jawaban untuk merebut seluruh poin ronde.",
        tone: "red",
        icon: "zap",
      };
    case "ROUND_COMPLETED":
      return {
        label: "Pemenang Ronde",
        teamId: game.roundWinnerId,
        description: "Konfirmasi hasil ronde untuk membagikan poin.",
        tone: "goldWinner",
        icon: "trophy",
      };
    case "PAUSED":
      return {
        label: "Permainan Dijeda",
        teamId: game.activeTeamId,
        description: "Lanjutkan permainan untuk meneruskan ronde.",
        tone: "muted",
        icon: "swords",
      };
    default:
      return {
        label: "Menunggu",
        teamId: null,
        description: "Panggung sedang disiapkan.",
        tone: "muted",
        icon: "swords",
      };
  }
}

export function TurnIndicator({ game }: TurnIndicatorProps) {
  const turn = resolveTurn(game);
  const teamName = turn.teamId ? getTeamName(game, turn.teamId) : "—";
  const toneClasses: Record<TurnContent["tone"], string> = {
    blue: "border-blue-400/25 bg-blue-500/[0.09] text-blue-100",
    gold: "border-gold-300/30 bg-gold-400/[0.08] text-gold-100",
    red: "border-red-400/35 bg-red-500/[0.12] text-red-100",
    goldWinner: "border-gold-300/40 bg-gold-400/[0.12] text-gold-100",
    muted: "border-white/10 bg-white/[0.04] text-slate-300",
  };
  const iconClasses: Record<TurnContent["tone"], string> = {
    blue: "border-blue-300/25 bg-blue-500/20 text-blue-100",
    gold: "border-gold-300/30 bg-gold-400/20 text-gold-100",
    red: "border-red-300/30 bg-red-500/20 text-red-100",
    goldWinner: "border-gold-300/40 bg-gold-400/20 text-gold-100",
    muted: "border-white/10 bg-white/[0.06] text-slate-300",
  };

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-2xl border p-3.5 backdrop-blur-xl",
        toneClasses[turn.tone],
      )}
      data-testid="turn-indicator"
    >
      <span
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border",
          iconClasses[turn.tone],
        )}
      >
        {turn.icon === "trophy" ? (
          <Trophy className="h-5 w-5" />
        ) : turn.icon === "zap" ? (
          <Zap className="h-5 w-5" />
        ) : (
          <Swords className="h-5 w-5" />
        )}
      </span>
      <div className="min-w-0">
        <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] opacity-70">{turn.label}</p>
        <p className="mt-0.5 truncate font-display text-xl font-semibold text-white">{teamName}</p>
        <p className="mt-0.5 text-xs leading-relaxed opacity-70">{turn.description}</p>
      </div>
    </div>
  );
}
