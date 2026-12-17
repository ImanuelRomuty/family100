"use client";

import { useParams } from "next/navigation";

import { CompetitionLeaderboardView } from "@/features/gameplay/competition-leaderboard-view";
import { GameModeGate } from "@/features/gameplay/game-mode-gate";

export default function LeaderboardPage() {
  const params = useParams<{ gameId: string }>();
  const gameId = typeof params?.gameId === "string" ? params.gameId : "";

  if (!gameId) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-ink-950 text-sm text-muted-foreground">
        ID permainan tidak valid.
      </div>
    );
  }

  return (
    <GameModeGate
      gameId={gameId}
      classic={
        <div className="flex min-h-dvh items-center justify-center bg-ink-950 px-6 text-center text-sm text-muted-foreground">
          Papan peringkat hanya tersedia untuk mode kompetisi.
        </div>
      }
      competition={<CompetitionLeaderboardView gameId={gameId} />}
    />
  );
}