"use client";

import { Crown, Users } from "lucide-react";

import { AnimatedNumber } from "@/components/shared/animated-number";
import { cn } from "@/lib/utils";
import type { Team } from "@/types";

interface TeamScoreCardProps {
  team: Team;
  side: "A" | "B";
  active?: boolean;
  winner?: boolean;
  compact?: boolean;
}

/**
 * Scoreboard tile used both in the desktop game header and the mobile
 * scoreboard strip. Active/winner states are shown with border and label, not
 * colour alone.
 */
export function TeamScoreCard({ team, side, active, winner, compact = false }: TeamScoreCardProps) {
  const isTeamA = side === "A";

  return (
    <div
      className={cn(
        "relative flex items-center gap-3 overflow-hidden rounded-xl border transition-colors",
        compact ? "px-3 py-2" : "px-4 py-3",
        isTeamA
          ? "border-blue-400/20 bg-blue-500/[0.09]"
          : "border-gold-300/20 bg-gold-400/[0.07]",
        active &&
          (isTeamA
            ? "border-blue-300/70 bg-blue-500/20 shadow-[0_0_30px_-12px_rgba(59,130,246,0.8)]"
            : "border-gold-300/70 bg-gold-400/[0.13] shadow-[0_0_30px_-12px_rgba(245,158,11,0.7)]"),
        winner && "border-gold-300/80",
      )}
      aria-current={active ? "true" : undefined}
    >
      <div
        className={cn(
          "flex shrink-0 items-center justify-center rounded-lg border font-display font-bold",
          compact ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm",
          isTeamA
            ? "border-blue-300/30 bg-blue-500/20 text-blue-100"
            : "border-gold-300/30 bg-gold-400/20 text-gold-100",
        )}
      >
        {winner ? <Crown className={compact ? "h-4 w-4" : "h-5 w-5"} /> : side}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p
            className={cn(
              "truncate font-display font-semibold uppercase tracking-[0.12em]",
              compact ? "text-[0.62rem] text-slate-400" : "text-[0.65rem] text-slate-400",
            )}
          >
            {team.name || `Tim ${side}`}
          </p>
          {active ? (
            <span
              className={cn(
                "hidden rounded-full px-1.5 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.1em] sm:inline-flex",
                isTeamA ? "bg-blue-400/20 text-blue-100" : "bg-gold-300/20 text-gold-100",
              )}
            >
              Giliran
            </span>
          ) : null}
        </div>
        <AnimatedNumber
          value={team.score}
          className={cn(
            "score-digit block font-display font-extrabold leading-none text-white",
            compact ? "mt-1 text-xl" : "mt-1.5 text-3xl",
          )}
        />
      </div>

      {winner ? (
        <span className="absolute right-3 top-2 hidden items-center gap-1 text-[0.58rem] font-bold uppercase tracking-[0.16em] text-gold-200 sm:inline-flex">
          <Users className="h-3 w-3" />
          Juara
        </span>
      ) : null}
    </div>
  );
}
