"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, History, Play, Plus, Trophy } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useGames } from "@/hooks/use-games";
import { continueGamePath, gameResultPath } from "@/lib/game-routes";
import { getGameOutcome, getStatusLabel } from "@/lib/game-labels";
import { cn, formatDateTime, formatPoints } from "@/lib/utils";
import type { GameRecord } from "@/types";

type HistoryFilter = "all" | "completed" | "active";

const FILTERS: Array<{ value: HistoryFilter; label: string }> = [
  { value: "all", label: "Semua" },
  { value: "completed", label: "Selesai" },
  { value: "active", label: "Berjalan" },
];

export default function HistoryPage() {
  const games = useGames();
  const [filter, setFilter] = useState<HistoryFilter>("all");

  const sorted = useMemo(() => {
    return [...(games ?? [])].sort(
      (a, b) => (b.finishedAt ?? b.updatedAt) - (a.finishedAt ?? a.updatedAt),
    );
  }, [games]);

  const completedCount = sorted.filter((game) => game.status === "GAME_COMPLETED").length;
  const activeCount = sorted.length - completedCount;

  const visible = sorted.filter((game) => {
    if (filter === "completed") return game.status === "GAME_COMPLETED";
    if (filter === "active") return game.status !== "GAME_COMPLETED";
    return true;
  });

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <PageHeader
        eyebrow="Arsip panggung"
        title="Riwayat Permainan"
        description="Semua permainan yang pernah dibuat di browser ini. Buka hasil untuk melihat pemenang dan rincian poin tiap ronde."
        actions={
          <Link href="/game/setup" className={cn(buttonVariants({ variant: "gold" }))}>
            <Plus className="h-4 w-4" />
            Permainan Baru
          </Link>
        }
      />

      <div className="mt-7 flex flex-wrap items-center gap-2">
        {FILTERS.map((item) => {
          const amount = item.value === "all" ? sorted.length : item.value === "completed" ? completedCount : activeCount;
          const active = filter === item.value;
          return (
            <Button
              key={item.value}
              type="button"
              variant={active ? "default" : "outline"}
              size="sm"
              onClick={() => setFilter(item.value)}
              aria-pressed={active}
            >
              {item.label}
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[0.65rem] font-bold",
                  active ? "bg-ink-950/20 text-ink-950" : "bg-ink-800 text-muted-foreground",
                )}
              >
                {amount}
              </span>
            </Button>
          );
        })}
      </div>

      {games === undefined ? (
        <div className="mt-6 space-y-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-36 w-full" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <EmptyState
          className="mt-6"
          icon={History}
          title="Belum ada riwayat permainan"
          description="Setiap permainan yang selesai akan tercatat di sini, lengkap dengan skor akhir, pemenang, dan rincian poin per ronde."
          action={
            <Link href="/game/setup" className={cn(buttonVariants({ variant: "gold" }))}>
              <Play className="h-4 w-4" />
              Mulai Permainan Pertama
            </Link>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState
          className="mt-6"
          icon={History}
          title={filter === "completed" ? "Belum ada permainan yang selesai" : "Tidak ada permainan berjalan"}
          description="Coba filter lain atau mulai permainan baru."
          action={
            <Button variant="outline" onClick={() => setFilter("all")}>
              Tampilkan Semua
            </Button>
          }
        />
      ) : (
        <div className="mt-6 overflow-hidden rounded-lg border border-border">
          {visible.map((game) => (
            <HistoryRow key={game.id} game={game} />
          ))}
        </div>
      )}
    </div>
  );
}

function HistoryRow({ game }: { game: GameRecord }) {
  const completed = game.status === "GAME_COMPLETED";
  const outcome = getGameOutcome(game);
  const date = completed ? game.finishedAt ?? game.updatedAt : game.updatedAt;

  return (
    <article className="flex flex-col gap-4 border-b border-border bg-ink-900 px-4 py-4 last:border-b-0 lg:flex-row lg:items-center lg:gap-6">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="mt-0.5 text-muted-foreground">
          {completed ? <Trophy className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={completed ? "gold" : game.status === "PAUSED" ? "destructive" : "default"}>
              {getStatusLabel(game.status, game.mode ?? "classic")}
            </Badge>
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarDays className="h-3.5 w-3.5" />
              {formatDateTime(date)}
            </span>
          </div>
          <h2 className="mt-2 truncate font-display text-lg font-semibold text-paper">
            <span className="text-teamA">{game.teamAName}</span>{" "}
            <span className="text-muted-foreground">vs</span>{" "}
            <span className="text-teamB">{game.teamBName}</span>
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {completed
              ? outcome.isDraw
                ? `Seri ${formatPoints(game.teamAScore)} — ${formatPoints(game.teamBScore)} setelah ${game.totalRounds} ronde`
                : `${outcome.winnerName} menang ${formatPoints(outcome.winnerScore)} — ${formatPoints(outcome.loserScore)} setelah ${game.totalRounds} ronde`
              : `Ronde ${game.currentRound} dari ${game.totalRounds} · ${formatPoints(game.teamAScore + game.teamBScore)} poin di papan`}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 lg:justify-end">
        <div className="flex items-center gap-4">
          <div className="text-left lg:text-right">
            <p className="max-w-[7rem] truncate text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-teamA">
              {game.teamAName}
            </p>
            <p className="score-digit font-display text-2xl font-bold text-teamA">
              {formatPoints(game.teamAScore)}
            </p>
          </div>
          <span className="font-display text-xs font-bold text-muted-foreground">—</span>
          <div>
            <p className="max-w-[7rem] truncate text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-teamB">
              {game.teamBName}
            </p>
            <p className="score-digit font-display text-2xl font-extrabold text-teamB">
              {formatPoints(game.teamBScore)}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center">
          {completed ? (
            <Link
              href={gameResultPath(game.id)}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              Lihat Hasil
            </Link>
          ) : (
            <Link
              href={continueGamePath(game.id, game.status)}
              className={cn(buttonVariants({ variant: "default", size: "sm" }))}
            >
              Lanjutkan
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
