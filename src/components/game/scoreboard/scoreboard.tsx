"use client";

import { TeamScoreCard } from "@/components/game/scoreboard/team-score-card";
import { cn } from "@/lib/utils";
import type { GameState } from "@/types";

interface ScoreboardProps {
  game: GameState;
  variant: "header" | "mobile" | "display";
  className?: string;
}

export function Scoreboard({ game, variant, className }: ScoreboardProps) {
  return (
    <div
      className={cn(
        variant === "header"
          ? "hidden items-center gap-2 lg:flex"
          : variant === "display"
            ? "grid grid-cols-2 gap-3 sm:gap-4"
            : "grid grid-cols-2 gap-2.5 lg:hidden",
        className,
      )}
      aria-label="Papan skor"
    >
      {game.teams.map((team, index) => (
        <TeamScoreCard
          key={team.id}
          team={team}
          side={index === 0 ? "A" : "B"}
          active={
            !["GAME_COMPLETED", "ROUND_COMPLETED", "PAUSED"].includes(game.gameStatus) &&
            game.activeTeamId === team.id
          }
          winner={game.gameStatus === "ROUND_COMPLETED" && game.roundWinnerId === team.id}
          compact={variant === "header"}
          size={variant === "display" ? "display" : "default"}
        />
      ))}
    </div>
  );
}
