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
import { GAME_STATUS_LABELS, getGameOutcome } from "@/lib/game-labels";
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
                  active ? "bg-white/15 text-white" : "bg-white/[0.06] text-slate-400",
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
        <div className="mt-6 space-y-3">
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
    <article className="surface-raised flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:gap-6">
      <div className="flex min-w-0 flex-1 items-start gap-4">
        <span
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border",
            completed
              ? "border-gold-300/25 bg-gold-400/10 text-gold-200"
              : "border-blue-400/25 bg-blue-500/10 text-blue-200",
          )}
        >
          {completed ? <Trophy className="h-5 w-5" /> : <Play className="h-5 w-5" />}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={completed ? "gold" : game.status === "PAUSED" ? "destructive" : "default"}>
              {GAME_STATUS_LABELS[game.status]}
            </Badge>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <CalendarDays className="h-3.5 w-3.5" />
              {formatDateTime(date)}
            </span>
          </div>
          <h2 className="mt-2 truncate font-display text-lg font-semibold text-white">
            {game.teamAName} <span className="text-slate-500">vs</span> {game.teamBName}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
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
            <p className="max-w-[7rem] truncate text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-blue-200/70">
              {game.teamAName}
            </p>
            <p className="score-digit font-display text-2xl font-extrabold text-white">
              {formatPoints(game.teamAScore)}
            </p>
          </div>
          <span className="font-display text-xs font-bold text-slate-500">—</span>
          <div>
            <p className="max-w-[7rem] truncate text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-gold-200/70">
              {game.teamBName}
            </p>
            <p className="score-digit font-display text-2xl font-extrabold text-white">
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
