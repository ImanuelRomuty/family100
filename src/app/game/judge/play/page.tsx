"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

import { GameScreen } from "@/features/gameplay/game-screen";

function OfflineJudgePlayer() {
  const searchParams = useSearchParams();
  const gameId = searchParams.get("id") ?? "";
  if (!gameId) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-ink-950 text-sm text-muted-foreground">
        ID permainan tidak ada.
      </div>
    );
  }
  return <GameScreen gameId={gameId} />;
}

export default function OfflineJudgePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-ink-950 text-sm text-muted-foreground">
          Menyiapkan Judge Panel...
        </div>
      }
    >
      <OfflineJudgePlayer />
    </Suspense>
  );
}
