"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

import { DisplayScreen } from "@/features/gameplay/display-screen";

function OfflineDisplayPlayer() {
  const searchParams = useSearchParams();
  const gameId = searchParams.get("id") ?? "";
  if (!gameId) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-ink-950 text-sm text-muted-foreground">
        ID permainan tidak ada.
      </div>
    );
  }
  return <DisplayScreen gameId={gameId} />;
}

export default function OfflineDisplayPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-ink-950 text-sm text-muted-foreground">
          Menyiapkan Public Display...
        </div>
      }
    >
      <OfflineDisplayPlayer />
    </Suspense>
  );
}
