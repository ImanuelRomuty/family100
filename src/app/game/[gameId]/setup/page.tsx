"use client";

import { useParams } from "next/navigation";

import { GameLobbyView } from "@/features/game-setup/game-lobby-view";

export default function GameSetupLobbyPage() {
  const params = useParams<{ gameId: string }>();
  const gameId = typeof params?.gameId === "string" ? params.gameId : "";

  if (!gameId) {
    return (
      <div className="mx-auto flex min-h-[50vh] items-center justify-center px-6 text-sm text-muted-foreground">
        ID permainan tidak valid.
      </div>
    );
  }

  return <GameLobbyView gameId={gameId} />;
}
