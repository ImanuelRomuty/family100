"use client";

import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Gamepad2,
  History,
  Layers,
  LibraryBig,
  Play,
  Plus,
  Radio,
  Settings,
  Sparkles,
  Swords,
  Tags,
  Trophy,
  Users,
} from "lucide-react";

import { AnimatedNumber } from "@/components/shared/animated-number";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { activeGames, completedGames, useGames } from "@/hooks/use-games";
import { useCategories, useQuestionBank } from "@/hooks/use-bank-data";
import { continueGamePath } from "@/lib/game-routes";
import { ACTIVE_STATUS_HINTS, GAME_STATUS_LABELS } from "@/lib/game-labels";
import { cn, formatDateTime, formatPoints } from "@/lib/utils";
import type { GameRecord } from "@/types";

const QUICK_ACTIONS = [
  {
    href: "/questions",
    title: "Bank Soal",
    description: "Tambah, ubah, dan impor pertanyaan survei lengkap dengan alias jawaban.",
    icon: LibraryBig,
    accent: "from-blue-500/25 to-blue-500/5 text-blue-200",
  },
  {
    href: "/categories",
    title: "Kategori",
    description: "Kelompokkan pertanyaan agar papan permainan selalu rapi dan mudah dicari.",
    icon: Tags,
    accent: "from-gold-400/20 to-gold-400/5 text-gold-200",
  },
  {
    href: "/history",
    title: "Riwayat Permainan",
    description: "Buka kembali hasil, skor akhir, dan rincian poin setiap ronde.",
    icon: History,
    accent: "from-emerald-400/20 to-emerald-400/5 text-emerald-200",
  },
  {
    href: "/settings",
    title: "Pengaturan",
    description: "Atur suara, baca aturan singkat, atau kelola data lokal di perangkat ini.",
    icon: Settings,
    accent: "from-purple-400/20 to-purple-400/5 text-purple-200",
  },
] as const;

export default function DashboardPage() {
  const games = useGames();
  const questions = useQuestionBank();
  const categories = useCategories();

  const active = activeGames(games);
  const finished = completedGames(games);
  const totalQuestions = questions?.length ?? 0;
  const totalAnswers = questions?.reduce((total, question) => total + question.answers.length, 0) ?? 0;
  const loading = games === undefined || questions === undefined || categories === undefined;

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <section className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-navy-800 via-navy-900 to-navy-950 p-6 shadow-panel sm:p-9 lg:p-12">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 -top-32 h-[420px] w-[420px] rounded-full bg-blue-500/20 blur-[110px]" />
          <div className="absolute -right-20 bottom-0 h-[320px] w-[320px] rounded-full bg-gold-400/10 blur-[100px]" />
          <div className="absolute inset-0 dot-grid opacity-25 [mask-image:linear-gradient(to_right,transparent,black_40%,transparent)]" />
        </div>

        <div className="relative grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="max-w-2xl">
            <Badge variant="gold" className="mb-5">
              <Sparkles className="h-3 w-3" />
              Panggung sudah siap
            </Badge>
            <h1 className="font-display text-4xl font-extrabold leading-[1.02] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Satu keluarga.
              <br />
              Dua tim.
              <span className="gold-text text-shadow-gold"> Seratus poin.</span>
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Family 100 adalah game show privat untuk dimainkan bersama orang terdekat. Satu host
              mengendalikan papan, dua tim berebut menjawab, dan setiap tebakan yang tepat membuka
              poin di depan mata.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/game/setup" className={cn(buttonVariants({ variant: "gold", size: "lg" }))}>
                <Play className="h-4 w-4" />
                Mulai Permainan Baru
              </Link>
              {active[0] ? (
                <Link
                  href={continueGamePath(active[0].id, active[0].status)}
                  className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
                >
                  <Gamepad2 className="h-4 w-4" />
                  Lanjutkan Permainan
                </Link>
              ) : (
                <Button variant="outline" size="lg" disabled title="Belum ada permainan berjalan">
                  <Gamepad2 className="h-4 w-4" />
                  Lanjutkan Permainan
                </Button>
              )}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-blue-300" />
                Tanpa login, tanpa akun
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-blue-300" />
                Data tersimpan di browser
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Radio className="h-3.5 w-3.5 text-blue-300" />
                Siap dimainkan offline
              </span>
            </div>
          </div>

          <HeroStageCard activeGame={active[0]} />
        </div>
      </section>

      <section className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4" aria-label="Ringkasan">
        <StatCard
          icon={Gamepad2}
          label="Permainan dimainkan"
          value={games?.length}
          hint={active.length > 0 ? `${active.length} masih berjalan` : "Belum ada yang berjalan"}
          loading={loading}
          tone="blue"
        />
        <StatCard
          icon={Trophy}
          label="Permainan selesai"
          value={finished.length}
          hint={
            finished.length > 0
              ? `Terakhir ${formatDateTime(finished[0]!.finishedAt ?? finished[0]!.updatedAt)}`
              : "Selesaikan ronde terakhirmu"
          }
          loading={loading}
          tone="gold"
        />
        <StatCard
          icon={LibraryBig}
          label="Pertanyaan di bank"
          value={totalQuestions}
          hint={`${totalAnswers} jawaban survei`}
          loading={loading}
          tone="emerald"
        />
        <StatCard
          icon={Tags}
          label="Kategori aktif"
          value={categories?.length}
          hint="Kuis makin mudah ditemukan"
          loading={loading}
          tone="purple"
        />
      </section>

      <section id="continue" className="mt-12 scroll-mt-24">
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">Lanjutkan permainan</p>
            <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              Panggung yang masih menyala
            </h2>
          </div>
          {active.length > 0 ? (
            <Link href="/history" className="inline-flex items-center gap-1.5 text-sm text-blue-300 hover:text-blue-200">
              Lihat semua riwayat
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>

        {loading ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-52 w-full" />
            <Skeleton className="hidden h-52 w-full lg:block" />
          </div>
        ) : active.length === 0 ? (
          <EmptyState
            icon={Radio}
            title="Belum ada permainan berjalan"
            description="Pilih pertanyaan, tentukan dua tim, lalu mulai pesta. Kalau browser ditutup di tengah permainan, semuanya tetap bisa dilanjutkan dari sini."
            action={
              <Link href="/game/setup" className={cn(buttonVariants({ variant: "default" }))}>
                <Plus className="h-4 w-4" />
                Buat Permainan Pertama
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {active.slice(0, 4).map((game) => (
              <ContinueGameCard key={game.id} game={game} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-12">
        <div className="mb-5">
          <p className="eyebrow">Ruang host</p>
          <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
            Semua yang kamu butuhkan
          </h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {QUICK_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.href}
                href={action.href}
                className="group surface-raised flex flex-col p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-blue-400/30 hover:shadow-glow"
              >
                <span
                  className={cn(
                    "mb-5 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br",
                    action.accent,
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="font-display text-lg font-semibold text-white">{action.title}</h3>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {action.description}
                </p>
                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-blue-300 transition-colors group-hover:text-blue-200">
                  Buka
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function ContinueGameCard({ game }: { game: GameRecord }) {
  const progress = Math.min(100, Math.max(8, (game.currentRound / game.totalRounds) * 100));

  return (
    <article className="surface-raised relative overflow-hidden p-5 sm:p-6">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-14 -top-14 h-40 w-40 rounded-full bg-blue-500/15 blur-3xl"
      />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <Badge variant={game.status === "PAUSED" ? "destructive" : game.status === "ROUND_COMPLETED" ? "gold" : "default"}>
            {GAME_STATUS_LABELS[game.status]}
          </Badge>
          <p className="mt-3 text-xs text-slate-400">{ACTIVE_STATUS_HINTS[game.status]}</p>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-gold-200">
          <Swords className="h-5 w-5" />
        </span>
      </div>

      <div className="relative mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="min-w-0">
          <p className="truncate font-display text-base font-semibold text-white sm:text-lg">
            {game.teamAName}
          </p>
          <p className="score-digit mt-1 font-display text-3xl font-extrabold text-blue-200">
            <AnimatedNumber value={game.teamAScore} />
          </p>
        </div>
        <span className="font-display text-[0.65rem] font-bold uppercase tracking-[0.22em] text-slate-500">
          vs
        </span>
        <div className="min-w-0 text-right">
          <p className="truncate font-display text-base font-semibold text-white sm:text-lg">
            {game.teamBName}
          </p>
          <p className="score-digit mt-1 font-display text-3xl font-extrabold text-gold-200">
            <AnimatedNumber value={game.teamBScore} />
          </p>
        </div>
      </div>

      <div className="relative mt-5">
        <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
          <span>
            Ronde {game.currentRound} dari {game.totalRounds}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {formatDateTime(game.updatedAt)}
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-blue-500 to-gold-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="relative mt-5 flex items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          {formatPoints(game.teamAScore + game.teamBScore)} poin berpindah tangan
        </p>
        <Link
          href={continueGamePath(game.id, game.status)}
          className={cn(buttonVariants({ variant: "default", size: "sm" }))}
        >
          Lanjutkan
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}

function HeroStageCard({ activeGame }: { activeGame: GameRecord | undefined }) {
  return (
    <div className="relative mx-auto w-full max-w-md lg:mx-0 lg:justify-self-end" aria-hidden="true">
      <div className="absolute -inset-6 rounded-[2.5rem] bg-blue-500/10 blur-2xl" />
      <div className="stage-panel relative p-5 sm:p-6">
        <div className="relative flex items-center justify-between">
          <div>
            <p className="font-display text-[0.65rem] font-bold uppercase tracking-[0.28em] text-blue-200/70">
              Family 100
            </p>
            <p className="mt-1 font-display text-lg font-semibold text-white">Papan skor malam ini</p>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-gold-300/30 bg-gold-400/10 text-gold-200">
            <Sparkles className="h-4 w-4" />
          </span>
        </div>

        <div className="relative mt-6 overflow-hidden rounded-2xl border border-gold-300/25 bg-gradient-to-b from-blue-600/30 to-navy-950/80 px-4 py-5 text-center">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold-300/70 to-transparent" />
          <p className="eyebrow !text-gold-200/70">Pertanyaan</p>
          <p className="mx-auto mt-2 max-w-[17rem] font-display text-lg font-semibold leading-snug text-white">
            {activeGame
              ? activeGame.state.currentQuestion.questionText
              : "Sebutkan sesuatu yang biasa dibawa saat bepergian."}
          </p>
        </div>

        <div className="relative mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-blue-400/25 bg-blue-500/10 p-3.5">
            <p className="truncate font-display text-xs font-semibold uppercase tracking-[0.18em] text-blue-200/80">
              {activeGame?.teamAName ?? "Tim Biru"}
            </p>
            <p className="score-digit mt-2 font-display text-3xl font-extrabold text-white">
              {activeGame?.teamAScore ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-gold-300/25 bg-gold-400/10 p-3.5">
            <p className="truncate font-display text-xs font-semibold uppercase tracking-[0.18em] text-gold-200/80">
              {activeGame?.teamBName ?? "Tim Emas"}
            </p>
            <p className="score-digit mt-2 font-display text-3xl font-extrabold text-white">
              {activeGame?.teamBScore ?? 0}
            </p>
          </div>
        </div>

        <div className="relative mt-4 space-y-2">
          {[
            { label: "Handphone", points: 30 },
            { label: "Dompet", points: 25 },
            { label: "Kunci", points: 20 },
          ].map((row, index) => (
            <div
              key={row.label}
              className="answer-slot answer-slot-hidden px-3.5 py-2.5"
              style={{ opacity: 1 - index * 0.18 }}
            >
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-100/50">
                {index + 1}
              </span>
              <span className="h-2 w-24 rounded-full bg-white/10" />
              <span className="font-display text-sm font-bold text-gold-200/50">{row.points}</span>
            </div>
          ))}
        </div>

        <div className="relative mt-5 flex items-center justify-between text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-slate-500">
          <span>Ronde {activeGame?.currentRound ?? 1} / {activeGame?.totalRounds ?? 5}</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-gold-300 shadow-[0_0_10px_rgba(253,224,71,0.9)]" />
            Siap dimainkan
          </span>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  loading,
  tone,
}: {
  icon: typeof Play;
  label: string;
  value: number | undefined;
  hint: string;
  loading: boolean;
  tone: "blue" | "gold" | "emerald" | "purple";
}) {
  const tones = {
    blue: "text-blue-200 border-blue-400/20 bg-blue-500/10",
    gold: "text-gold-200 border-gold-300/25 bg-gold-400/10",
    emerald: "text-emerald-200 border-emerald-400/20 bg-emerald-500/10",
    purple: "text-purple-200 border-purple-400/20 bg-purple-500/10",
  } as const;

  return (
    <div className="surface flex items-start gap-3.5 p-4 sm:p-5">
      <span className={cn("hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border sm:inline-flex", tones[tone])}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-slate-400">
          {label}
        </p>
        {loading ? (
          <Skeleton className="mt-2 h-8 w-16" />
        ) : (
          <p className="score-digit mt-1 font-display text-3xl font-extrabold text-white">
            {value ?? 0}
          </p>
        )}
        <p className="mt-1 truncate text-xs text-slate-500">{hint}</p>
      </div>
    </div>
  );
}
