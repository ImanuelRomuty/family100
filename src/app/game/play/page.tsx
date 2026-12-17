"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { offlineJudgePath } from "@/lib/game-routes";

function OfflinePlayRedirect() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const gameId = searchParams.get("id") ?? "";

  useEffect(() => {
    if (!gameId) return;
    router.replace(offlineJudgePath(gameId));
  }, [gameId, router]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-ink-950 text-sm text-muted-foreground">
      Membuka Judge Panel...
    </div>
  );
}

export default function OfflinePlayPage() {
  return (
    <Suspense fallback={<div className="flex min-h-dvh items-center justify-center bg-ink-950" />}>
      <OfflinePlayRedirect />
    </Suspense>
  );
}
