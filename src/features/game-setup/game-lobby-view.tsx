"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Monitor, Play, Swords } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { loadGameRecord } from "@/database/repositories/games-repository";
import {
  gameDisplayPath,
  gameJudgePath,
  gameResultPath,
  offlineDisplayPath,
  offlineJudgePath,
} from "@/lib/game-routes";
import { getErrorMessage } from "@/lib/errors";
import { isOffline } from "@/lib/offline";
import { cn } from "@/lib/utils";
import type { GameRecord } from "@/types";

interface GameLobbyViewProps {
  gameId: string;
}

export function GameLobbyView({ gameId }: GameLobbyViewProps) {
  const [game, setGame] = useState<GameRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadGameRecord(gameId)
      .then((record) => {
        if (cancelled) return;
        if (!record) {
          setError("Permainan tidak ditemukan di browser ini.");
          return;
        }
        setGame(record);
      })
      .catch((cause) => {
        if (!cancelled) setError(getErrorMessage(cause));
      });
    return () => {
      cancelled = true;
    };
  }, [gameId]);

  if (error) {
    return (
      <div className="mx-auto flex min-h-[50vh] w-full max-w-xl flex-col items-center justify-center px-6 text-center">
        <h1 className="font-display text-2xl font-bold text-paper">Lobby tidak dapat dibuka</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error}</p>
        <Link href="/dashboard" className={cn(buttonVariants({ variant: "gold" }), "mt-6")}>
          Kembali ke Dashboard
        </Link>
      </div>
    );
  }

  if (!game) {
    return (
      <div className="mx-auto w-full max-w-[1100px] px-4 py-10 text-sm text-muted-foreground">
        Memuat persiapan permainan...
      </div>
    );
  }

  const completed = game.status === "GAME_COMPLETED";
  const judgeHref = isOffline() ? offlineJudgePath(game.id) : gameJudgePath(game.id);
  const displayHref = isOffline() ? offlineDisplayPath(game.id) : gameDisplayPath(game.id);

  function openDisplay() {
    window.open(displayHref, `family100-display-${gameId}`, "noopener,noreferrer");
  }

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <PageHeader
        eyebrow="Persiapan acara"
        title="Siapkan Dua Jendela"
        description="Buka Judge Panel di layar laptop dan Public Display di proyektor. Gunakan mode Extend, bukan Mirror."
      />

      <section className="mt-8 grid gap-4 lg:grid-cols-2">
        <article className="surface p-6">
          <Badge variant="gold">Laptop · privat</Badge>
          <h2 className="mt-3 font-display text-2xl font-bold text-paper">Judge Panel</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Juri melihat kunci jawaban, alias, input peserta, dan seluruh kontrol permainan.
          </p>
          {completed ? (
            <Link href={gameResultPath(game.id)} className={cn(buttonVariants({ variant: "gold" }), "mt-6")}>
              Lihat Hasil
            </Link>
          ) : (
            <Link href={judgeHref} className={cn(buttonVariants({ variant: "gold" }), "mt-6")} data-testid="open-judge">
              <Play className="h-4 w-4" />
              Buka Judge Panel
            </Link>
          )}
        </article>

        <article className="surface p-6">
          <Badge>Proyektor · publik</Badge>
          <h2 className="mt-3 font-display text-2xl font-bold text-paper">Public Display</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Peserta hanya melihat pertanyaan, jawaban yang sudah terbuka, skor, dan strike.
          </p>
          <Button type="button" variant="outline" className="mt-6" onClick={openDisplay} data-testid="open-display-lobby">
            <Monitor className="h-4 w-4" />
            Buka Public Display
          </Button>
        </article>
      </section>

      <section className="surface mt-4 p-5">
        <div className="flex items-center gap-2 text-sm text-paper">
          <Swords className="h-4 w-4 text-muted-foreground" />
          <span className="text-teamA">{game.teamAName}</span>
          <span className="text-muted-foreground">vs</span>
          <span className="text-teamB">{game.teamBName}</span>
          <span className="text-muted-foreground">· {game.totalRounds} ronde</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Setelah kedua jendela terbuka, uji satu jawaban di Judge Panel dan pastikan Public Display ikut berubah.
        </p>
      </section>
    </div>
  );
}
