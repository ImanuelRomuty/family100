"use client";

import Link from "next/link";
import {
  ArrowRight,
  Clock,
  FileText,
  FolderOpen,
  History,
  Play,
  Plus,
  Settings,
} from "lucide-react";

import { AnimatedNumber } from "@/components/shared/animated-number";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { activeGames, completedGames, useGames } from "@/hooks/use-games";
import { useCategories, useQuestionBank } from "@/hooks/use-bank-data";
import { continueGamePath } from "@/lib/game-routes";
import {
  ACTIVE_STATUS_HINTS,
  GAME_STATUS_LABELS,
  getActiveStatusHint,
  getStatusLabel,
} from "@/lib/game-labels";
import { cn, formatDateTime, formatPoints } from "@/lib/utils";
import type { GameRecord } from "@/types";

const QUICK_ACTIONS = [
  {
    href: "/questions",
    title: "Bank Soal",
    description: "Tambah, ubah, dan impor pertanyaan beserta alias jawaban.",
    icon: FileText,
  },
  {
    href: "/categories",
    title: "Kategori",
    description: "Kelompokkan pertanyaan agar mudah dicari saat setup.",
    icon: FolderOpen,
  },
  {
    href: "/history",
    title: "Riwayat",
    description: "Buka hasil, skor akhir, dan rincian poin setiap ronde.",
    icon: History,
  },
  {
    href: "/settings",
    title: "Pengaturan",
    description: "Atur suara, baca aturan, atau kelola data lokal.",
    icon: Settings,
  },
] as const;

export default function DashboardPage() {
  const games = useGames();
  const questions = useQuestionBank();
  const categories = useCategories();

  const active = activeGames(games);
  const finished = completedGames(games);
  const totalQuestions = questions?.length ?? 0;
  const loading = games === undefined || questions === undefined || categories === undefined;

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <section className="border-b border-border pb-8">
        <p className="eyebrow">Host</p>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-paper sm:text-5xl">
          Family 100
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Satu laptop, dua jendela. Judge Panel di layar host, Public Display di proyektor.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link
            href="/game/setup/competition"
            className={cn(buttonVariants({ variant: "default", size: "lg" }))}
            data-testid="start-competition"
          >
            <Play className="h-4 w-4" />
            Kompetisi Multi-Tim
          </Link>
          <Link
            href="/game/setup?mode=classic"
            className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
            data-testid="start-classic"
          >
            Mode Klasik (Face Off)
          </Link>
          {active[0] ? (
            <Link
              href={continueGamePath(active[0].id, active[0].status, active[0].mode ?? "classic")}
              className={cn(buttonVariants({ variant: "secondary", size: "lg" }))}
            >
              Lanjutkan Permainan
            </Link>
          ) : (
            <Button variant="secondary" size="lg" disabled title="Belum ada permainan berjalan">
              Lanjutkan Permainan
            </Button>
          )}
        </div>
      </section>

      <section className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border lg:grid-cols-4" aria-label="Ringkasan">
        <StatCell label="Berjalan" value={active.length} loading={loading} />
        <StatCell label="Selesai" value={finished.length} loading={loading} />
        <StatCell label="Pertanyaan" value={totalQuestions} loading={loading} />
        <StatCell label="Kategori" value={categories?.length} loading={loading} />
      </section>

      <section id="continue" className="mt-10 scroll-mt-24">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Permainan berjalan</p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-paper">Lanjutkan dari sini</h2>
          </div>
          {active.length > 0 ? (
            <Link href="/history" className="inline-flex items-center gap-1.5 text-sm text-signal hover:underline">
              Lihat riwayat
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>

        {loading ? (
          <div className="grid gap-3">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : active.length === 0 ? (
          <EmptyState
            icon={Play}
            title="Belum ada permainan berjalan"
            description="Pilih mode Kompetisi Multi-Tim atau Klasik Face Off, lalu buka Judge Panel dan Public Display."
            action={
              <Link href="/game/setup/competition" className={cn(buttonVariants({ variant: "default" }))}>
                <Plus className="h-4 w-4" />
                Buat Permainan Pertama
              </Link>
            }
          />
        ) : (
          <div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
            {active.slice(0, 4).map((game) => (
              <ContinueGameRow key={game.id} game={game} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-10">
        <p className="eyebrow">Pengelolaan</p>
        <h2 className="mt-1 font-display text-2xl font-semibold text-paper">Ruang host</h2>
        <div className="mt-4 divide-y divide-border overflow-hidden rounded-lg border border-border">
          {QUICK_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.href}
                href={action.href}
                className="flex items-center gap-3 px-4 py-3.5 hover:bg-ink-800"
              >
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-paper">{action.title}</span>
                  <span className="block truncate text-sm text-muted-foreground">{action.description}</span>
                </span>
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function ContinueGameRow({ game }: { game: GameRecord }) {
  const mode = game.mode ?? "classic";
  const isCompetition = mode === "competition";
  const statusLabel = isCompetition
    ? (game.status as string)
    : GAME_STATUS_LABELS[game.status as keyof typeof GAME_STATUS_LABELS] ?? game.status;
  const hint = isCompetition
    ? getActiveStatusHint(game.status, mode)
    : ACTIVE_STATUS_HINTS[game.status as keyof typeof ACTIVE_STATUS_HINTS] ?? "";

  return (
    <article className="flex flex-col gap-4 bg-ink-900 px-4 py-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={mode === "competition" ? "gold" : "default"}>
            {isCompetition ? "Kompetisi" : "Klasik"}
          </Badge>
          <Badge variant={game.status === "PAUSED" ? "destructive" : game.status === "ROUND_COMPLETED" ? "gold" : "default"}>
            {isCompetition ? getStatusLabel(game.status, mode) : statusLabel}
          </Badge>
          <span className="text-xs text-muted-foreground">{hint}</span>
        </div>
        <p className="mt-2 font-display text-lg font-semibold text-paper">
          {isCompetition && game.name ? (
            <span>{game.name}</span>
          ) : (
            <>
              <span className="text-teamA">{game.teamAName}</span>{" "}
              <span className="text-muted-foreground">vs</span>{" "}
              <span className="text-teamB">{game.teamBName}</span>
            </>
          )}
        </p>
        <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Clock className="h-3 w-3" />
          {isCompetition
            ? `Babak ${game.currentRound} · ${game.teamAName} & ${game.teamBName}`
            : `Ronde ${game.currentRound} dari ${game.totalRounds}`}{" "}
          · {formatDateTime(game.updatedAt)}
        </p>
      </div>
      <div className="flex items-center gap-5">
        <div className="text-right">
          <p className="text-[0.68rem] uppercase tracking-[0.08em] text-teamA">{game.teamAName}</p>
          <p className="score-digit font-display text-2xl font-bold text-teamA">
            <AnimatedNumber value={game.teamAScore} />
          </p>
        </div>
        <div className="text-right">
          <p className="text-[0.68rem] uppercase tracking-[0.08em] text-teamB">{game.teamBName}</p>
          <p className="score-digit font-display text-2xl font-bold text-teamB">
            <AnimatedNumber value={game.teamBScore} />
          </p>
        </div>
        <Link
          href={continueGamePath(game.id, game.status, mode)}
          className={cn(buttonVariants({ variant: "default", size: "sm" }))}
        >
          Lanjutkan
        </Link>
      </div>
      <span className="sr-only">{formatPoints(game.teamAScore + game.teamBScore)} poin di papan</span>
    </article>
  );
}

function StatCell({
  label,
  value,
  loading,
}: {
  label: string;
  value: number | undefined;
  loading: boolean;
}) {
  return (
    <div className="bg-ink-900 px-4 py-4">
      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-muted-foreground">{label}</p>
      {loading ? (
        <Skeleton className="mt-2 h-8 w-12" />
      ) : (
        <p className="score-digit mt-1 font-display text-3xl font-bold text-paper">{value ?? 0}</p>
      )}
    </div>
  );
}
