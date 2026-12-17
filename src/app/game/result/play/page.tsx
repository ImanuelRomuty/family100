"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { GameResultView } from "@/features/game-history/game-result-view";
import { cn } from "@/lib/utils";

function OfflineResult() {
  const searchParams = useSearchParams();
  const gameId = searchParams.get("id") ?? "";

  if (!gameId) {
    return (
      <div className="mx-auto flex min-h-[60vh] w-full max-w-2xl flex-col items-center justify-center px-6 text-center">
        <h1 className="font-display text-2xl font-bold text-paper">Hasil tidak dapat dibuka</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Buka hasil permainan dari riwayat agar ID-nya tersimpan dengan benar.
        </p>
        <Link href="/history" className={cn(buttonVariants({ variant: "gold" }), "mt-6")}>
          Buka Riwayat Permainan
        </Link>
      </div>
    );
  }

  return <GameResultView gameId={gameId} />;
}

function FallbackLoading() {
  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-4">
        <Skeleton className="mx-auto h-6 w-40" />
        <Skeleton className="mx-auto h-16 w-2/3" />
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  );
}

export default function OfflineResultPage() {
  return (
    <Suspense fallback={<FallbackLoading />}>
      <OfflineResult />
    </Suspense>
  );
}
