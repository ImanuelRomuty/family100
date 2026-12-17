"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

import { gameJudgePath } from "@/lib/game-routes";

export default function GamePage() {
  const params = useParams<{ gameId: string }>();
  const router = useRouter();
  const gameId = typeof params?.gameId === "string" ? params.gameId : "";

  useEffect(() => {
    if (!gameId) return;
    router.replace(gameJudgePath(gameId));
  }, [gameId, router]);

  if (!gameId) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-ink-950 px-6 text-center text-sm text-muted-foreground">
        ID permainan tidak valid.
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-ink-950 text-sm text-muted-foreground">
      Membuka Judge Panel...
    </div>
  );
}
