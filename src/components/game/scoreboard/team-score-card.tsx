"use client";

import { AnimatedNumber } from "@/components/shared/animated-number";
import { cn } from "@/lib/utils";
import type { Team } from "@/types";

interface TeamScoreCardProps {
  team: Team;
  side: "A" | "B";
  active?: boolean;
  winner?: boolean;
  compact?: boolean;
  size?: "default" | "display";
}

export function TeamScoreCard({
  team,
  side,
  active,
  winner,
  compact = false,
  size = "default",
}: TeamScoreCardProps) {
  const isTeamA = side === "A";
  const display = size === "display";

  return (
    <div
      className={cn(
        "relative flex items-center overflow-hidden rounded-lg border bg-ink-800",
        compact ? "gap-2.5 px-3 py-2" : display ? "gap-4 px-4 py-4 sm:px-5 sm:py-5" : "gap-3 px-3.5 py-3",
        isTeamA ? "border-l-4 border-l-teamA" : "border-l-4 border-l-teamB",
        active
          ? isTeamA
            ? "border-teamA/70"
            : "border-teamB/70"
          : "border-border",
        winner && (isTeamA ? "border-teamA" : "border-teamB"),
      )}
      aria-current={active ? "true" : undefined}
    >
      <div
        className={cn(
          "flex shrink-0 items-center justify-center font-display font-bold",
          compact ? "h-8 w-8 text-sm" : display ? "h-14 w-14 text-2xl sm:h-16 sm:w-16 sm:text-3xl" : "h-11 w-11 text-base",
          isTeamA ? "bg-teamA text-teamA-foreground" : "bg-teamB text-teamB-foreground",
        )}
      >
        {side}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p
            className={cn(
              "truncate font-display font-semibold uppercase tracking-[0.1em]",
              compact ? "text-[0.62rem]" : display ? "text-sm" : "text-[0.68rem]",
              isTeamA ? "text-teamA" : "text-teamB",
            )}
          >
            {team.name || `Tim ${side}`}
          </p>
          {active ? (
            <span
              className={cn(
                "font-bold uppercase tracking-[0.1em]",
                compact ? "hidden text-[0.55rem] sm:inline-flex" : display ? "text-[0.7rem]" : "text-[0.58rem]",
                isTeamA ? "text-teamA" : "text-teamB",
              )}
            >
              Giliran
            </span>
          ) : null}
        </div>
        <AnimatedNumber
          value={team.score}
          className={cn(
            "score-digit block font-display font-bold leading-none",
            isTeamA ? "text-teamA" : "text-teamB",
            compact ? "mt-1 text-xl" : display ? "mt-1.5 text-5xl sm:text-6xl lg:text-7xl" : "mt-1.5 text-4xl",
          )}
        />
      </div>

      {winner ? (
        <span
          className={cn(
            "absolute right-3 top-2 font-bold uppercase tracking-[0.12em]",
            compact ? "hidden text-[0.58rem] sm:inline-flex" : "text-[0.62rem]",
            isTeamA ? "text-teamA" : "text-teamB",
          )}
        >
          Juara
        </span>
      ) : null}
    </div>
  );
}
