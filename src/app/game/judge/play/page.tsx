"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

import { GameScreen } from "@/features/gameplay/game-screen";

function OfflineJudgePlayer() {
  const searchParams = useSearchParams();
  const gameId = searchParams.get("id") ?? "";
  if (!gameId) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-navy-950 text-sm text-slate-400">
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
        <div className="flex min-h-dvh items-center justify-center bg-navy-950 text-sm text-slate-400">
          Menyiapkan Judge Panel...
        </div>
      }
    >
      <OfflineJudgePlayer />
    </Suspense>
  );
}
