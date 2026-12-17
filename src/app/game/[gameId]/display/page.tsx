"use client";

import { useParams } from "next/navigation";

import { CompetitionDisplayScreen } from "@/features/gameplay/competition-display-screen";
import { GameModeGate } from "@/features/gameplay/game-mode-gate";
import { DisplayScreen } from "@/features/gameplay/display-screen";

export default function DisplayPage() {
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
      classic={<DisplayScreen gameId={gameId} />}
      competition={<CompetitionDisplayScreen gameId={gameId} />}
    />
  );
}