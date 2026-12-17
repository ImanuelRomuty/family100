"use client";

import { useParams } from "next/navigation";

import { CompetitionJudgeScreen } from "@/features/gameplay/competition-judge-screen";
import { GameModeGate } from "@/features/gameplay/game-mode-gate";
import { GameScreen } from "@/features/gameplay/game-screen";

export default function JudgePage() {
  const params = useParams<{ gameId: string }>();
  const gameId = typeof params?.gameId === "string" ? params.gameId : "";

  if (!gameId) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-ink-950 px-6 text-center text-sm text-muted-foreground">
        ID permainan tidak valid.
      </div>
    );
  }

  return (
    <GameModeGate
      gameId={gameId}
      classic={<GameScreen gameId={gameId} />}
      competition={<CompetitionJudgeScreen gameId={gameId} />}
    />
  );
}