"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

import { GameLobbyView } from "@/features/game-setup/game-lobby-view";

function OfflineLobby() {
  const searchParams = useSearchParams();
  const gameId = searchParams.get("id") ?? "";
  if (!gameId) {
    return (
      <div className="mx-auto flex min-h-[50vh] items-center justify-center px-6 text-sm text-muted-foreground">
        ID permainan tidak ada.
      </div>
    );
  }
  return <GameLobbyView gameId={gameId} />;
}

export default function OfflineSetupLobbyPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-[1100px] px-4 py-10 text-sm text-muted-foreground">
          Memuat persiapan permainan...
        </div>
      }
    >
      <OfflineLobby />
    </Suspense>
  );
}
