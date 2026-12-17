"use client";

import { useParams } from "next/navigation";
import { Home } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { GameResultView } from "@/features/game-history/game-result-view";
import { cn } from "@/lib/utils";

export default function NestedGameResultPage() {
  const params = useParams<{ gameId: string }>();
  const gameId = typeof params?.gameId === "string" ? params.gameId : "";

  if (!gameId) {
    return (
      <div className="mx-auto flex min-h-[60vh] w-full max-w-2xl flex-col items-center justify-center px-6 text-center">
        <h1 className="font-display text-2xl font-bold text-white">Hasil tidak dapat dibuka</h1>
        <p className="mt-2 text-sm text-muted-foreground">ID permainan tidak valid.</p>
        <Link href="/dashboard" className={cn(buttonVariants({ variant: "gold" }), "mt-6")}>
          <Home className="h-4 w-4" />
          Kembali ke Dashboard
        </Link>
      </div>
    );
  }

  return <GameResultView gameId={gameId} />;
}
