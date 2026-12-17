"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

import { gameResultPath } from "@/lib/game-routes";

export default function GameResultPage() {
  const params = useParams<{ gameId: string }>();
  const router = useRouter();
  const gameId = typeof params?.gameId === "string" ? params.gameId : "";

  useEffect(() => {
    if (!gameId) return;
    router.replace(gameResultPath(gameId));
  }, [gameId, router]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center text-sm text-muted-foreground">
      Membuka hasil permainan...
    </div>
  );
}
