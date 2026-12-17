"use client";

import { useParams } from "next/navigation";

import { GameScreen } from "@/features/gameplay/game-screen";

export default function JudgePage() {
  const params = useParams<{ gameId: string }>();
  const gameId = typeof params?.gameId === "string" ? params.gameId : "";

  if (!gameId) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-navy-950 px-6 text-center text-sm text-slate-400">
        ID permainan tidak valid.
      </div>
    );
  }

  return <GameScreen gameId={gameId} />;
}
