"use client";

import { Badge } from "@/components/ui/badge";
import { GAME_STATUS_LABELS } from "@/lib/game-labels";
import { cn } from "@/lib/utils";
import type { GameStatus } from "@/types";

interface RoundIndicatorProps {
  currentRound: number;
  totalRounds: number;
  status: GameStatus;
  className?: string;
}

function phaseVariant(status: GameStatus) {
  if (status === "STEAL") return "destructive" as const;
  if (status === "ROUND_COMPLETED" || status === "GAME_COMPLETED") return "gold" as const;
  if (status === "PAUSED") return "muted" as const;
  return "default" as const;
}

export function RoundIndicator({ currentRound, totalRounds, status, className }: RoundIndicatorProps) {
  return (
    <div className={cn("flex items-center gap-2", className)} data-testid="round-indicator">
      <Badge variant="outline" className="border-white/15 text-slate-200">
        Ronde {currentRound}/{totalRounds}
      </Badge>
      <Badge variant={phaseVariant(status)} className="hidden sm:inline-flex">
        {GAME_STATUS_LABELS[status]}
      </Badge>
    </div>
  );
}
