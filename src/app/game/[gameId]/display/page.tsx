"use client";

import { useParams } from "next/navigation";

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

  return <DisplayScreen gameId={gameId} />;
}
