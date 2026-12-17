"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ArrowRight,
  Check,
  ChevronLeft,
  LibraryBig,
  ListOrdered,
  Play,
  Plus,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { loadGameWithRounds } from "@/database/repositories/games-repository";
import { useCategories, useQuestionBank } from "@/hooks/use-bank-data";
import { DEFAULT_ROUNDS, MAX_ROUNDS, MAX_TEAM_NAME_LENGTH } from "@/engine/game-rules";
import { createGameSession } from "@/features/game-setup/game-service";
import { getErrorMessage } from "@/lib/errors";
import { gameSetupPath, offlineSetupPath } from "@/lib/game-routes";
import { cacheCurrentRouteForOffline, fullPageNavigate, isOffline } from "@/lib/offline";
import { shuffle } from "@/lib/shuffle";
import { cn } from "@/lib/utils";
import { getValidationMessage } from "@/lib/zod";
import type { QuestionWithAnswers } from "@/types";
import { gameSetupSchema } from "@/validations/game";
import { questionFormSchema } from "@/validations/question";

export function GameSetupView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rematchId = searchParams.get("rematch");
  const questions = useQuestionBank();
  const categories = useCategories();

  const [teamAName, setTeamAName] = useState("Tim A");
  const [teamBName, setTeamBName] = useState("Tim B");
  const [totalRounds, setTotalRounds] = useState(DEFAULT_ROUNDS);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rematchLoaded, setRematchLoaded] = useState(false);
  const rematchRef = useRef<string | null>(null);

  const loading = questions === undefined || categories === undefined;
  const availableQuestions = useMemo(() => questions ?? [], [questions]);
  const maxRounds = Math.max(1, Math.min(MAX_ROUNDS, availableQuestions.length || 1));

  useEffect(() => {
    if (!questions) return;
    const allowed = Math.max(1, Math.min(MAX_ROUNDS, questions.length || 1));
    setTotalRounds((current) => Math.min(current, allowed));
    setSelectedIds((current) => current.slice(0, allowed));
  }, [questions]);

  useEffect(() => {
    if (!rematchId || !questions) return;
    if (rematchRef.current === rematchId) return;
    rematchRef.current = rematchId;

    let cancelled = false;
    loadGameWithRounds(rematchId)
      .then((result) => {
        if (cancelled) return;
        if (!result) {
          toast.error("Permainan sebelumnya tidak ditemukan");
          setRematchLoaded(true);
          return;
        }

        const available = new Set(questions.map((question) => question.id));
        const orderedIds = Array.from(
          new Set(
            result.rounds
              .slice()
              .sort((a, b) => a.roundNumber - b.roundNumber)
              .map((round) => round.questionSnapshot.id),
          ),
        ).filter((id) => available.has(id));

        const allowed = Math.max(1, Math.min(MAX_ROUNDS, questions.length || 1));
        const nextRounds = Math.min(result.game.totalRounds, allowed);
        setTeamAName(result.game.teamAName);
        setTeamBName(result.game.teamBName);
        setTotalRounds(nextRounds);
        setSelectedIds(orderedIds.slice(0, nextRounds));
        setRematchLoaded(true);

        if (orderedIds.length < result.game.totalRounds) {
          toast("Beberapa pertanyaan lama sudah tidak tersedia", {
            description: "Pilih pertanyaan pengganti agar jumlahnya sesuai dengan jumlah ronde.",
          });
        }
      })
      .catch((cause) => {
        if (cancelled) return;
        toast.error("Gagal memuat permainan sebelumnya", { description: getErrorMessage(cause) });
        setRematchLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [rematchId, questions]);

  const questionById = useMemo(
    () => new Map(availableQuestions.map((question) => [question.id, question])),
    [availableQuestions],
  );

  const selectedQuestions = useMemo(
    () => selectedIds.map((id) => questionById.get(id)).filter((question): question is QuestionWithAnswers => Boolean(question)),
    [selectedIds, questionById],
  );

  const filteredQuestions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id-ID");
    return availableQuestions.filter((question) => {
      if (categoryFilter !== "all" && question.categoryId !== categoryFilter) return false;
      if (!query) return true;
      return `${question.questionText} ${question.categoryName ?? ""}`
        .toLocaleLowerCase("id-ID")
        .includes(query);
    });
  }, [availableQuestions, categoryFilter, search]);

  useEffect(() => {
    if (categories && categoryFilter !== "all" && !categories.some((category) => category.id === categoryFilter)) {
      setCategoryFilter("all");
    }
  }, [categories, categoryFilter]);

  const selectedCount = selectedIds.length;
  const isFull = selectedCount >= totalRounds;

  const invalidQuestions = selectedQuestions.filter((question) => {
    return !questionFormSchema.safeParse({
      questionText: question.questionText,
      categoryId: question.categoryId,
      surveyCount: question.surveyCount,
      answers: question.answers.map((answer) => ({
        answerText: answer.answerText,
        aliases: [...answer.aliases],
        points: answer.points,
      })),
    }).success;
  });

  const setupCheck = gameSetupSchema.safeParse({
    teamAName,
    teamBName,
    totalRounds,
    questionIds: selectedIds,
  });

  const problems: string[] = [];
  if (!teamAName.trim()) problems.push("Nama Tim A wajib diisi.");
  if (!teamBName.trim()) problems.push("Nama Tim B wajib diisi.");
  if (selectedCount < totalRounds) {
    problems.push(`Pilih ${totalRounds - selectedCount} pertanyaan lagi untuk ${totalRounds} ronde.`);
  } else if (selectedCount > totalRounds) {
    problems.push("Pertanyaan yang dipilih melebihi jumlah ronde.");
  }
  if (invalidQuestions.length > 0) {
    problems.push(
      `${invalidQuestions.length} pertanyaan terpilih tidak valid. Buka Bank Soal untuk memperbaikinya.`,
    );
  }
  if (!setupCheck.success && problems.length === 0) {
    problems.push(getValidationMessage(setupCheck.error));
  }
  if (!questions || questions.length === 0) {
    problems.push("Belum ada pertanyaan di bank soal.");
  }
  const canStart = problems.length === 0 && !starting && !loading;

  function toggleQuestion(questionId: string) {
    setError(null);
    setSelectedIds((current) => {
      if (current.includes(questionId)) {
        return current.filter((id) => id !== questionId);
      }
      if (current.length >= totalRounds) {
        toast("Jumlah ronde sudah penuh", {
          description: `Kamu sudah memilih ${totalRounds} pertanyaan. Kurangi ronde atau lepas salah satu pertanyaan.`,
        });
        return current;
      }
      return [...current, questionId];
    });
  }

  function moveSelected(index: number, direction: -1 | 1) {
    setSelectedIds((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const copy = [...current];
      const item = copy[index];
      const swap = copy[target];
      if (!item || !swap) return current;
      copy[index] = swap;
      copy[target] = item;
      return copy;
    });
  }

  function handleRoundsChange(value: string) {
    const next = Number(value);
    setTotalRounds(next);
    setSelectedIds((current) => current.slice(0, next));
    setError(null);
  }

  function handleShuffle() {
    if (selectedIds.length < 2) return;
    setSelectedIds((current) => shuffle(current));
  }

  async function handleStart() {
    setError(null);
    const parsed = gameSetupSchema.safeParse({
      teamAName,
      teamBName,
      totalRounds,
      questionIds: selectedIds,
    });
    if (!parsed.success) {
      const message = getValidationMessage(parsed.error);
      setError(message);
      toast.error("Persiapan belum lengkap", { description: message });
      return;
    }
    if (invalidQuestions.length > 0) {
      const message = "Ada pertanyaan terpilih yang tidak valid. Perbaiki dulu di Bank Soal.";
      setError(message);
      toast.error("Pertanyaan tidak valid", { description: message });
      return;
    }

    setStarting(true);
    try {
      const started = await createGameSession(parsed.data);
      if (isOffline()) {
        fullPageNavigate(offlineSetupPath(started.gameId));
        return;
      }
      await cacheCurrentRouteForOffline(gameSetupPath(started.gameId));
      router.push(gameSetupPath(started.gameId));
    } catch (cause) {
      const message = getValidationMessage(cause);
      setError(message);
      toast.error("Gagal memulai permainan", { description: message });
      setStarting(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <PageHeader eyebrow="Persiapan" title="Susun Panggungmu" description="Memuat bank soal dan kategori..." />
        <div className="mt-8 grid gap-4 lg:grid-cols-[340px_1fr]">
          <Skeleton className="h-[420px] w-full" />
          <Skeleton className="h-[560px] w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-8 pb-28 sm:px-6 sm:py-10 lg:px-8 lg:pb-10">
      <PageHeader
        eyebrow={rematchId ? "Ulang tanding" : "Persiapan"}
        title={rematchId ? "Atur Ulang Panggung" : "Susun Panggungmu"}
        description="Tentukan nama tim, jumlah ronde, lalu pilih pertanyaan dalam urutan yang kamu inginkan. Setelah dimulai, bank soal tidak akan mengubah permainan ini."
        actions={
          <Link href="/dashboard" className={cn(buttonVariants({ variant: "outline" }))}>
            <ChevronLeft className="h-4 w-4" />
            Kembali
          </Link>
        }
      />

      {rematchId && rematchLoaded ? (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-gold-300/20 bg-gold-400/[0.07] p-4 text-sm text-gold-100">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Nama tim dan pertanyaan dari permainan sebelumnya sudah disiapkan. Periksa kembali
            pilihanmu sebelum memulai ulang.
          </p>
        </div>
      ) : null}

      <section className="mt-8 grid gap-4 lg:grid-cols-2">
        <div className="surface-raised p-5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-400/25 bg-blue-500/15 font-display text-xs font-bold text-blue-100">
              A
            </span>
            <Label htmlFor="team-a-name" className="text-slate-200">
              Nama Tim A
            </Label>
          </div>
          <Input
            id="team-a-name"
            data-testid="team-a-name"
            value={teamAName}
            onChange={(event) => setTeamAName(event.target.value)}
            maxLength={MAX_TEAM_NAME_LENGTH}
            placeholder="Contoh: Tim Biru"
            className="mt-3 h-12 border-blue-400/20 text-base"
            autoComplete="off"
          />
          <p className="mt-2 text-xs text-slate-500">Tampil di sisi kiri papan skor.</p>
        </div>

        <div className="surface-raised p-5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-gold-300/25 bg-gold-400/15 font-display text-xs font-bold text-gold-100">
              B
            </span>
            <Label htmlFor="team-b-name" className="text-slate-200">
              Nama Tim B
            </Label>
          </div>
          <Input
            id="team-b-name"
            data-testid="team-b-name"
            value={teamBName}
            onChange={(event) => setTeamBName(event.target.value)}
            maxLength={MAX_TEAM_NAME_LENGTH}
            placeholder="Contoh: Tim Emas"
            className="mt-3 h-12 border-gold-300/20 text-base"
            autoComplete="off"
          />
          <p className="mt-2 text-xs text-slate-500">Tampil di sisi kanan papan skor.</p>
        </div>
      </section>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[360px_1fr]">
        <aside className="space-y-4 lg:sticky lg:top-24">
          <div className="surface-raised p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="eyebrow">Format</p>
                <h2 className="mt-1 font-display text-xl font-semibold text-white">Jumlah Ronde</h2>
              </div>
              <Badge variant="gold">{selectedCount}/{totalRounds}</Badge>
            </div>
            <Select value={String(totalRounds)} onValueChange={handleRoundsChange}>
              <SelectTrigger className="mt-4" aria-label="Jumlah ronde" data-testid="round-count">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: maxRounds }, (_, index) => index + 1).map((count) => (
                  <SelectItem key={count} value={String(count)}>
                    {count} ronde{count === DEFAULT_ROUNDS ? " · standar" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              Satu ronde berisi satu pertanyaan. Tersedia {availableQuestions.length} pertanyaan di
              bank soal, maksimal {maxRounds} ronde.
            </p>
          </div>

          <div className="surface-raised p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Urutan permainan</p>
                <h2 className="mt-1 font-display text-xl font-semibold text-white">Ronde Terpilih</h2>
              </div>
              <ListOrdered className="mt-1 h-5 w-5 text-gold-200" />
            </div>

            {selectedQuestions.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-white/12 px-4 py-6 text-center text-sm text-slate-500">
                Belum ada pertanyaan dipilih. Ambil pertanyaan dari bank soal di sebelah kanan.
              </div>
            ) : (
              <ol className="mt-4 space-y-2">
                {selectedQuestions.map((question, index) => (
                  <li
                    key={question.id}
                    className="flex items-start gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5"
                  >
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-blue-500/20 font-display text-[0.65rem] font-bold text-blue-100">
                      {index + 1}
                    </span>
                    <p className="min-w-0 flex-1 text-xs leading-relaxed text-slate-300">
                      <span className="line-clamp-2">{question.questionText}</span>
                      <span className="mt-1 block text-[0.65rem] uppercase tracking-[0.12em] text-slate-500">
                        {question.categoryName ?? "Tanpa kategori"}
                      </span>
                    </p>
                    <div className="flex shrink-0 flex-col gap-0.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="h-6 w-6"
                        aria-label={`Naikkan pertanyaan ronde ${index + 1}`}
                        disabled={index === 0}
                        onClick={() => moveSelected(index, -1)}
                      >
                        <ArrowUp className="h-3 w-3" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="h-6 w-6"
                        aria-label={`Turunkan pertanyaan ronde ${index + 1}`}
                        disabled={index === selectedQuestions.length - 1}
                        onClick={() => moveSelected(index, 1)}
                      >
                        <ArrowDown className="h-3 w-3" />
                      </Button>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="h-6 w-6 hover:bg-red-500/15 hover:text-red-200"
                      aria-label={`Lepas pertanyaan ${index + 1}`}
                      onClick={() => toggleQuestion(question.id)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </li>
                ))}
              </ol>
            )}

            <div className="mt-4 flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="flex-1"
                disabled={selectedCount < 2 || starting}
                onClick={handleShuffle}
              >
                <Shuffle className="h-3.5 w-3.5" />
                Acak Urutan
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={selectedCount === 0 || starting}
                onClick={() => setSelectedIds([])}
              >
                Kosongkan
              </Button>
            </div>
          </div>

          <div className="surface-raised p-5">
            {problems.length > 0 ? (
              <ul className="mb-4 space-y-1.5 text-xs leading-relaxed text-slate-400">
                {problems.slice(0, 3).map((problem) => (
                  <li key={problem} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-gold-300" />
                    {problem}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mb-4 flex items-center gap-2 text-xs text-emerald-200">
                <Check className="h-3.5 w-3.5" />
                Semua siap. Panggung bisa dimulai.
              </p>
            )}

            {error ? (
              <p role="alert" className="mb-4 rounded-lg border border-red-400/25 bg-red-500/10 p-2.5 text-xs text-red-100">
                {error}
              </p>
            ) : null}

            <Button
              type="button"
              variant="gold"
              size="lg"
              className="hidden w-full lg:inline-flex"
              disabled={!canStart}
              onClick={handleStart}
              data-testid="start-game"
            >
              {starting ? "Menyiapkan panggung..." : "Mulai Permainan"}
              <Play className="h-4 w-4" />
            </Button>
          </div>
        </aside>

        <section className="surface p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="eyebrow">Bank soal</p>
              <h2 className="mt-1 font-display text-xl font-semibold text-white">Pilih Pertanyaan</h2>
            </div>
            <Badge variant={isFull ? "gold" : "default"}>
              {selectedCount} dari {totalRounds} dipilih
            </Badge>
          </div>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari pertanyaan..."
                aria-label="Cari pertanyaan untuk ronde"
                className="pl-10"
              />
            </div>
            <div className="sm:w-[220px]">
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger aria-label="Filter kategori pertanyaan">
                  <SelectValue placeholder="Semua kategori" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua kategori</SelectItem>
                  {categories?.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {availableQuestions.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-white/12 px-5 py-10 text-center">
              <LibraryBig className="mx-auto h-8 w-8 text-blue-200/60" />
              <h3 className="mt-3 font-display text-lg font-semibold text-white">Bank soal masih kosong</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Tambahkan pertanyaan terlebih dahulu, lalu kembali ke halaman ini.
              </p>
              <Link href="/questions" className={cn(buttonVariants({ variant: "gold" }), "mt-5")}>
                <Plus className="h-4 w-4" />
                Buka Bank Soal
              </Link>
            </div>
          ) : filteredQuestions.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-white/12 px-5 py-10 text-center text-sm text-slate-400">
              Tidak ada pertanyaan yang cocok dengan pencarian.
            </div>
          ) : (
            <div className="mt-4 max-h-[680px] space-y-2.5 overflow-y-auto pr-1">
              {filteredQuestions.map((question) => {
                const order = selectedIds.indexOf(question.id);
                const selected = order >= 0;
                const disabled = !selected && isFull;
                const totalPoints = question.answers.reduce((total, answer) => total + answer.points, 0);
                return (
                  <button
                    key={question.id}
                    type="button"
                    role="checkbox"
                    aria-checked={selected}
                    aria-disabled={disabled}
                    disabled={disabled}
                    onClick={() => toggleQuestion(question.id)}
                    data-testid={`setup-question-${question.id}`}
                    className={cn(
                      "group flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-all",
                      selected
                        ? "border-gold-300/40 bg-gold-400/[0.08] shadow-[0_14px_36px_-24px_rgba(245,158,11,0.7)]"
                        : "border-white/[0.08] bg-white/[0.025] hover:border-blue-400/30 hover:bg-white/[0.045]",
                      disabled && "cursor-not-allowed opacity-45 hover:border-white/[0.08] hover:bg-white/[0.025]",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors",
                        selected
                          ? "border-gold-300/60 bg-gold-300 text-navy-950"
                          : "border-white/15 bg-transparent text-transparent",
                      )}
                    >
                      {selected ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium leading-snug text-slate-100">
                        {question.questionText}
                      </span>
                      <span className="mt-2 flex flex-wrap items-center gap-1.5 text-[0.68rem] uppercase tracking-[0.12em] text-slate-500">
                        <span className="rounded-full border border-white/10 px-2 py-0.5">
                          {question.categoryName ?? "Tanpa kategori"}
                        </span>
                        <span>{question.answers.length} jawaban</span>
                        <span>·</span>
                        <span>{totalPoints} poin</span>
                      </span>
                    </span>
                    {selected ? (
                      <span className="shrink-0 rounded-lg bg-gold-300/15 px-2 py-1 font-display text-[0.65rem] font-bold text-gold-200">
                        Ronde {order + 1}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" />
              {teamAName.trim() || "Tim A"} vs {teamBName.trim() || "Tim B"}
            </span>
            <Link href="/questions" className="text-blue-300 hover:text-blue-200">
              Kelola Bank Soal
            </Link>
          </div>
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-navy-950/95 px-4 py-3 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-[1440px] items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-slate-400">
              {selectedCount}/{totalRounds} pertanyaan dipilih
            </p>
            <p className="truncate text-xs text-slate-500">
              {problems.length > 0 ? problems[0] : "Siap dimulai"}
            </p>
          </div>
          <Button
            type="button"
            variant="gold"
            disabled={!canStart}
            onClick={handleStart}
            data-testid="start-game-mobile"
          >
            {starting ? "Menyiapkan..." : "Mulai"}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
