"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Download,
  LibraryBig,
  Pencil,
  Plus,
  Search,
  SearchX,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { QuestionFormDialog } from "@/features/question-bank/question-form-dialog";
import {
  downloadQuestionBankFile,
  exportQuestionBank,
  importQuestionBank,
} from "@/features/question-bank/question-bank-service";
import { useCategories, useQuestionBank } from "@/hooks/use-bank-data";
import { deleteQuestion } from "@/database/repositories/questions-repository";
import { getErrorMessage } from "@/lib/errors";
import { getValidationMessage } from "@/lib/zod";
import type { QuestionWithAnswers } from "@/types";

export default function QuestionsPage() {
  const questions = useQuestionBank();
  const categories = useCategories();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionWithAnswers | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<QuestionWithAnswers | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loading = questions === undefined || categories === undefined;

  useEffect(() => {
    if (categories && categoryFilter !== "all" && !categories.some((category) => category.id === categoryFilter)) {
      setCategoryFilter("all");
    }
  }, [categories, categoryFilter]);

  const filteredQuestions = useMemo(() => {
    if (!questions) return [];
    const query = search.trim().toLocaleLowerCase("id-ID");
    return questions.filter((question) => {
      if (categoryFilter !== "all" && question.categoryId !== categoryFilter) return false;
      if (!query) return true;
      const haystack = [
        question.questionText,
        question.categoryName ?? "",
        ...question.answers.map((answer) => answer.answerText),
        ...question.answers.flatMap((answer) => answer.aliases),
      ]
        .join(" ")
        .toLocaleLowerCase("id-ID");
      return haystack.includes(query);
    });
  }, [questions, categoryFilter, search]);

  const totalPoints = questions?.reduce(
    (total, question) => total + question.answers.reduce((sum, answer) => sum + answer.points, 0),
    0,
  );
  const hasActiveFilters = search.trim().length > 0 || categoryFilter !== "all";

  function openCreate() {
    setEditingQuestion(null);
    setFormOpen(true);
  }

  function openEdit(question: QuestionWithAnswers) {
    setEditingQuestion(question);
    setFormOpen(true);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteQuestion(deleteTarget.id);
      toast.success("Pertanyaan dihapus", {
        description: "Permainan yang sudah dibuat tetap memakai snapshot pertanyaan lama.",
      });
      setDeleteTarget(null);
    } catch (cause) {
      toast.error("Gagal menghapus pertanyaan", { description: getErrorMessage(cause) });
    } finally {
      setDeleting(false);
    }
  }

  async function handleImportFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setImporting(true);
    try {
      const text = await file.text();
      let payload: unknown;
      try {
        payload = JSON.parse(text);
      } catch {
        throw new Error("File bukan JSON yang valid.");
      }

      const summary = await importQuestionBank(payload);
      const details = [
        `${summary.questionsImported} pertanyaan berhasil diimpor.`,
        summary.categoriesCreated > 0 ? `${summary.categoriesCreated} kategori baru dibuat.` : null,
        summary.skipped.length > 0 ? `${summary.skipped.length} dilewati.` : null,
      ]
        .filter(Boolean)
        .join(" ");

      if (summary.skipped.length > 0) {
        toast.warning("Impor selesai dengan catatan", {
          description: `${details} ${summary.skipped[0]?.reason ?? ""}`.trim(),
        });
      } else {
        toast.success("Bank soal berhasil diimpor", { description: details });
      }
    } catch (cause) {
      toast.error("Impor gagal", {
        description: getValidationMessage(cause),
      });
    } finally {
      setImporting(false);
    }
  }

  async function handleExport() {
    setExporting(true);
    try {
      const payload = await exportQuestionBank();
      downloadQuestionBankFile(payload);
      toast.success("Bank soal diekspor", {
        description: `${payload.questions.length} pertanyaan dan ${payload.categories.length} kategori disimpan sebagai file JSON.`,
      });
    } catch (cause) {
      toast.error("Ekspor gagal", { description: getErrorMessage(cause) });
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <PageHeader
        eyebrow="Ruang host"
        title="Bank Soal"
        description="Kelola pertanyaan Family 100 lengkap dengan poin, urutan, dan alias jawaban. Perubahan di sini tidak mengubah permainan yang sudah berjalan."
        actions={
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImportFile}
              data-testid="import-questions-input"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
              data-testid="import-questions"
              title="Impor file JSON hasil ekspor Family 100"
            >
              <Upload className="h-4 w-4" />
              {importing ? "Mengimpor..." : "Impor"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleExport}
              disabled={exporting || loading || (questions?.length ?? 0) === 0}
              data-testid="export-questions"
              title="Unduh seluruh bank soal sebagai JSON"
            >
              <Download className="h-4 w-4" />
              {exporting ? "Mengekspor..." : "Ekspor"}
            </Button>
            <Button type="button" variant="gold" onClick={openCreate} data-testid="new-question">
              <Plus className="h-4 w-4" />
              Tambah Pertanyaan
            </Button>
          </>
        }
      />

      <div className="mt-6 flex flex-wrap items-center gap-2.5">
        <Badge variant="outline">
          <LibraryBig className="h-3 w-3" />
          {questions?.length ?? 0} pertanyaan
        </Badge>
        <Badge variant="outline">
          {questions?.reduce((total, question) => total + question.answers.length, 0) ?? 0} jawaban
        </Badge>
        <Badge variant="gold">
          {totalPoints ?? 0} total poin
        </Badge>
      </div>

      <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari pertanyaan, jawaban, atau alias..."
            aria-label="Cari pertanyaan"
            data-testid="question-search"
            className="pl-10"
          />
        </div>
        <div className="flex items-center gap-2 sm:w-[260px]">
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger aria-label="Filter kategori" data-testid="question-category-filter">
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
          {hasActiveFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch("");
                setCategoryFilter("all");
              }}
            >
              Reset
            </Button>
          ) : null}
        </div>
      </div>

      <p className="mt-4 text-xs text-slate-500" aria-live="polite">
        Menampilkan {filteredQuestions.length} dari {questions?.length ?? 0} pertanyaan
      </p>

      {loading ? (
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-64 w-full" />
          ))}
        </div>
      ) : questions.length === 0 ? (
        <EmptyState
          className="mt-5"
          icon={LibraryBig}
          title="Bank soal masih kosong"
          description="Tambahkan pertanyaan pertama, atau impor file bank soal Family 100 yang sudah kamu miliki."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="gold" onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Tambah Pertanyaan
              </Button>
              <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                <Upload className="h-4 w-4" />
                Impor JSON
              </Button>
            </div>
          }
        />
      ) : filteredQuestions.length === 0 ? (
        <EmptyState
          className="mt-5"
          icon={SearchX}
          title="Tidak ada pertanyaan yang cocok"
          description="Coba kata kunci lain atau tampilkan semua kategori."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setCategoryFilter("all");
              }}
            >
              Tampilkan Semua
            </Button>
          }
        />
      ) : (
        <div className="mt-5 grid items-start gap-4 lg:grid-cols-2">
          {filteredQuestions.map((question) => (
            <QuestionCard
              key={question.id}
              question={question}
              onEdit={() => openEdit(question)}
              onDelete={() => setDeleteTarget(question)}
            />
          ))}
        </div>
      )}

      {categories && categories.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-gold-300/20 bg-gold-400/[0.07] p-4 text-sm text-gold-100">
          Belum ada kategori.{" "}
          <Link href="/categories" className="font-semibold underline underline-offset-2 hover:text-white">
            Buat kategori
          </Link>{" "}
          sebelum menambahkan pertanyaan baru.
        </div>
      ) : null}

      <QuestionFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingQuestion(null);
        }}
        question={editingQuestion}
        categories={categories ?? []}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
        title="Hapus pertanyaan ini?"
        description={
          <span>
            <span className="block font-medium text-slate-200">{deleteTarget?.questionText}</span>
            <span className="mt-2 block">
              Pertanyaan dan {deleteTarget?.answers.length ?? 0} jawabannya akan dihapus dari bank
              soal. Permainan yang sudah berjalan atau tersimpan di riwayat tetap aman karena memakai
              snapshot.
            </span>
          </span>
        }
        confirmLabel="Hapus Pertanyaan"
        onConfirm={handleDelete}
        busy={deleting}
        destructive
      />
    </div>
  );
}

function QuestionCard({
  question,
  onEdit,
  onDelete,
}: {
  question: QuestionWithAnswers;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const maxPoints = question.answers.reduce(
    (total, answer) => total + answer.points,
    0,
  );
  const preview = question.answers.slice(0, 3);
  const remaining = question.answers.length - preview.length;
  const aliasCount = question.answers.reduce((total, answer) => total + answer.aliases.length, 0);

  return (
    <article className="surface-raised group p-5 transition-all duration-300 hover:border-blue-400/25 sm:p-6" data-testid={`question-card-${question.id}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">{question.categoryName ?? "Tanpa kategori"}</Badge>
          <Badge variant="muted">{question.answers.length} jawaban</Badge>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Edit pertanyaan: ${question.questionText}`}
            onClick={onEdit}
          >
            <Pencil />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Hapus pertanyaan: ${question.questionText}`}
            onClick={onDelete}
            className="hover:bg-red-500/15 hover:text-red-200"
          >
            <Trash2 />
          </Button>
        </div>
      </div>

      <h2 className="mt-4 font-display text-lg font-semibold leading-snug text-white">
        {question.questionText}
      </h2>

      <div className="mt-4 space-y-1.5">
        {preview.map((answer, index) => (
          <div
            key={answer.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-white/[0.025] px-3 py-2 text-sm"
          >
            <span className="min-w-0 truncate text-slate-200">
              <span className="mr-2 font-display text-[0.65rem] font-bold text-slate-500">
                {String(index + 1).padStart(2, "0")}
              </span>
              {answer.answerText}
            </span>
            <span className="font-display text-sm font-bold text-gold-200">{answer.points}</span>
          </div>
        ))}
        {remaining > 0 ? (
          <p className="px-1 pt-1 text-xs text-slate-500">+{remaining} jawaban lainnya</p>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-4 text-xs text-slate-500">
        <span>
          {maxPoints} poin · {aliasCount} alias · {question.surveyCount} responden
        </span>
      </div>
    </article>
  );
}
