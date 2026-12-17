"use client";

import { Swords, Trophy, Zap } from "lucide-react";

import { getFaceOffProgress, getTeamName } from "@/engine/game-rules";
import { cn } from "@/lib/utils";
import { TEAM_A_ID, type GameState, type TeamId } from "@/types";

interface TurnIndicatorProps {
  game: GameState;
  size?: "default" | "display";
}

interface TurnContent {
  label: string;
  teamId: TeamId | null;
  description: string;
  tone: "team" | "steal" | "winner" | "muted";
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
          tone: "team",
          icon: "swords",
        };
      }
      if (progress.bothAttempted && progress.isTie) {
        return {
          label: "Face Off seri",
          teamId: game.faceOffTeamId,
          description: "Minta jawaban tambahan, atau pilih tim utama secara manual.",
          tone: "team",
          icon: "swords",
        };
      }
      return {
        label: "Giliran Face Off",
        teamId: game.faceOffTeamId,
        description: "Kedua tim memberi jawaban awal secara bergantian.",
        tone: "team",
        icon: "swords",
      };
    }
    case "MAIN_PLAY":
      return {
        label: "Giliran Menjawab",
        teamId: game.activeTeamId,
        description: "Tiga strike berarti giliran berakhir dan tim lawan mendapat kesempatan steal.",
        tone: "team",
        icon: "zap",
      };
    case "STEAL":
      return {
        label: "Kesempatan Steal",
        teamId: game.stealTeamId,
        description: "Satu jawaban untuk merebut seluruh poin ronde.",
        tone: "steal",
        icon: "zap",
      };
    case "ROUND_COMPLETED":
      return {
        label: "Pemenang Ronde",
        teamId: game.roundWinnerId,
        description: "Konfirmasi hasil ronde untuk membagikan poin.",
        tone: "winner",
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

function teamIsA(teamId: TeamId | null): boolean {
  return teamId === TEAM_A_ID;
}

export function TurnIndicator({ game, size = "default" }: TurnIndicatorProps) {
  const turn = resolveTurn(game);
  const teamName = turn.teamId ? getTeamName(game, turn.teamId) : "—";
  const isA = teamIsA(turn.teamId);
  const display = size === "display";

  const barClass =
    turn.tone === "steal"
      ? "border-strike/60 bg-strike/10"
      : turn.tone === "muted"
        ? "border-border bg-ink-800"
        : turn.teamId
          ? isA
            ? "border-teamA/55 bg-teamA/10"
            : "border-teamB/55 bg-teamB/10"
          : "border-border bg-ink-800";

  const accentClass =
    turn.tone === "steal"
      ? "text-strike"
      : turn.tone === "muted"
        ? "text-muted-foreground"
        : turn.teamId
          ? isA
            ? "text-teamA"
            : "text-teamB"
          : "text-muted-foreground";

  return (
    <div
      className={cn(
        "flex items-center gap-3 border-l-4 px-3.5",
        display ? "min-h-16 py-3 sm:min-h-[4.5rem] sm:px-5" : "min-h-14 py-2.5",
        barClass,
        turn.tone === "steal"
          ? "border-l-strike"
          : turn.tone === "muted" || !turn.teamId
            ? "border-l-border"
            : isA
              ? "border-l-teamA"
              : "border-l-teamB",
      )}
      data-testid="turn-indicator"
    >
      <span
        className={cn(
          "flex shrink-0 items-center justify-center",
          display ? "h-12 w-12" : "h-9 w-9",
          accentClass,
        )}
      >
        {turn.icon === "trophy" ? (
          <Trophy className={display ? "h-6 w-6" : "h-5 w-5"} />
        ) : turn.icon === "zap" ? (
          <Zap className={display ? "h-6 w-6" : "h-5 w-5"} />
        ) : (
          <Swords className={display ? "h-6 w-6" : "h-5 w-5"} />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn("font-bold uppercase tracking-[0.18em]", display ? "text-xs" : "text-[0.62rem]", accentClass)}>
          {turn.label}
        </p>
        <p
          className={cn(
            "truncate font-display font-semibold text-paper",
            display ? "text-2xl sm:text-3xl" : "text-lg",
          )}
        >
          {teamName}
        </p>
        {display ? null : (
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{turn.description}</p>
        )}
      </div>
    </div>
  );
}
