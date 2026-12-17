"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { normalizeAnswerText } from "@/engine/answer-matcher";
import {
  createQuestion,
  updateQuestion,
} from "@/database/repositories/questions-repository";
import { getValidationMessage } from "@/lib/zod";
import type { Category, QuestionWithAnswers } from "@/types";
import { MAX_ANSWERS, MIN_ANSWERS } from "@/engine/game-rules";
import { questionFormSchema } from "@/validations/question";

interface AnswerField {
  key: string;
  answerText: string;
  aliases: string;
  points: string;
}

interface QuestionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  question: QuestionWithAnswers | null;
  categories: Category[];
  onSaved?: () => void;
}

export function parseAliases(value: string): string[] {
  const seen = new Set<string>();
  const aliases: string[] = [];
  for (const raw of value.split(/[,;\n]/)) {
    const alias = raw.trim();
    const key = normalizeAnswerText(alias);
    if (!alias || !key || seen.has(key)) continue;
    seen.add(key);
    aliases.push(alias);
  }
  return aliases;
}

let fieldSequence = 0;
function nextFieldKey(): string {
  fieldSequence += 1;
  return `answer-field-${fieldSequence}`;
}

function emptyAnswer(): AnswerField {
  return { key: nextFieldKey(), answerText: "", aliases: "", points: "" };
}

export function QuestionFormDialog({
  open,
  onOpenChange,
  question,
  categories,
  onSaved,
}: QuestionFormDialogProps) {
  const [questionText, setQuestionText] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [surveyCount, setSurveyCount] = useState("100");
  const [answers, setAnswers] = useState<AnswerField[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const formTopRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (question) {
      setQuestionText(question.questionText);
      setCategoryId(question.categoryId);
      setSurveyCount(String(question.surveyCount));
      setAnswers(
        question.answers
          .slice()
          .sort((a, b) => a.displayOrder - b.displayOrder)
          .map((answer) => ({
            key: nextFieldKey(),
            answerText: answer.answerText,
            aliases: answer.aliases.join(", "),
            points: String(answer.points),
          })),
      );
    } else {
      setQuestionText("");
      setCategoryId(categories[0]?.id ?? "");
      setSurveyCount("100");
      setAnswers([emptyAnswer(), emptyAnswer(), emptyAnswer()]);
    }
    setSaving(false);
  }, [open, question, categories]);

  const noCategories = categories.length === 0;

  function updateAnswer(index: number, patch: Partial<AnswerField>) {
    setAnswers((current) =>
      current.map((answer, currentIndex) =>
        currentIndex === index ? { ...answer, ...patch } : answer,
      ),
    );
  }

  function addAnswer() {
    setAnswers((current) => {
      if (current.length >= MAX_ANSWERS) return current;
      return [...current, emptyAnswer()];
    });
  }

  function removeAnswer(index: number) {
    setAnswers((current) => {
      if (current.length <= MIN_ANSWERS) return current;
      return current.filter((_, currentIndex) => currentIndex !== index);
    });
  }

  function moveAnswer(index: number, direction: -1 | 1) {
    setAnswers((current) => {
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (noCategories) {
      setError("Belum ada kategori. Buat kategori terlebih dahulu sebelum menambah pertanyaan.");
      return;
    }

    const parsed = questionFormSchema.safeParse({
      questionText: questionText.trim(),
      categoryId,
      surveyCount: surveyCount.trim() === "" ? undefined : Number(surveyCount),
      answers: answers.map((answer) => ({
        answerText: answer.answerText.trim(),
        aliases: parseAliases(answer.aliases),
        points: answer.points.trim() === "" ? undefined : Number(answer.points),
      })),
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Periksa kembali data pertanyaan.");
      formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }

    setSaving(true);
    try {
      if (question) {
        await updateQuestion(question.id, parsed.data);
        toast.success("Pertanyaan diperbarui", {
          description: "Perubahan berlaku untuk permainan baru. Snapshot permainan lama tetap aman.",
        });
      } else {
        await createQuestion(parsed.data);
        toast.success("Pertanyaan ditambahkan", {
          description: "Pertanyaan baru siap dipilih di Game Setup.",
        });
      }
      onSaved?.();
      onOpenChange(false);
    } catch (cause) {
      setError(getValidationMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!saving) onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{question ? "Edit Pertanyaan" : "Tambah Pertanyaan"}</DialogTitle>
          <DialogDescription>
            Susun pertanyaan survei, poin tiap jawaban, dan alias yang diterima sistem. Minimal{" "}
            {MIN_ANSWERS} dan maksimal {MAX_ANSWERS} jawaban.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div ref={formTopRef} />
          {noCategories ? (
            <div className="flex items-start gap-3 rounded-xl border border-gold-300/25 bg-gold-400/10 p-3.5 text-sm text-gold-100">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Bank soal membutuhkan kategori.{" "}
                <Link href="/categories" className="underline underline-offset-2 hover:text-paper">
                  Buat kategori terlebih dahulu
                </Link>
                , lalu kembali ke sini.
              </p>
            </div>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-red-400/30 bg-red-500/10 p-3.5 text-sm text-red-100"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{error}</p>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="question-text">Pertanyaan</Label>
            <Textarea
              id="question-text"
              data-testid="question-text"
              value={questionText}
              onChange={(event) => setQuestionText(event.target.value)}
              placeholder="Contoh: Sebutkan sesuatu yang biasa dibawa saat bepergian."
              maxLength={280}
              rows={3}
              required
            />
            <p className="text-xs text-muted-foreground">Tampil besar di papan permainan. Maksimal 280 karakter.</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
            <div className="space-y-2">
              <Label htmlFor="question-category">Kategori</Label>
              <Select value={categoryId} onValueChange={setCategoryId} disabled={noCategories}>
                <SelectTrigger id="question-category" data-testid="question-category">
                  <SelectValue placeholder="Pilih kategori" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="question-survey-count">Jumlah responden</Label>
              <Input
                id="question-survey-count"
                data-testid="question-survey-count"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={surveyCount}
                onChange={(event) => setSurveyCount(event.target.value)}
              />
            </div>
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-paper">Jawaban survei</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Urutan baris = urutan jawaban di papan. Poin harus bilangan bulat positif.
                </p>
              </div>
              <span className="text-xs font-medium text-muted-foreground">
                {answers.length}/{MAX_ANSWERS}
              </span>
            </div>

            <div className="space-y-3">
              {answers.map((answer, index) => (
                <div
                  key={answer.key}
                  className="rounded-md border border-border bg-ink-950 p-3.5"
                  data-testid={`answer-row-${index}`}
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                      Jawaban {index + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Naikkan jawaban ${index + 1}`}
                        disabled={index === 0}
                        onClick={() => moveAnswer(index, -1)}
                      >
                        <ArrowUp />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Turunkan jawaban ${index + 1}`}
                        disabled={index === answers.length - 1}
                        onClick={() => moveAnswer(index, 1)}
                      >
                        <ArrowDown />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Hapus jawaban ${index + 1}`}
                        disabled={answers.length <= MIN_ANSWERS}
                        onClick={() => removeAnswer(index)}
                        className="hover:bg-red-500/15 hover:text-red-200"
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-[1fr_120px]">
                    <div className="space-y-1.5">
                      <Label htmlFor={`answer-text-${index}`} className="normal-case tracking-normal text-muted-foreground">
                        Teks jawaban
                      </Label>
                      <Input
                        id={`answer-text-${index}`}
                        data-testid={`answer-text-${index}`}
                        value={answer.answerText}
                        onChange={(event) => updateAnswer(index, { answerText: event.target.value })}
                        placeholder="Contoh: Handphone"
                        maxLength={120}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`answer-points-${index}`} className="normal-case tracking-normal text-muted-foreground">
                        Poin
                      </Label>
                      <Input
                        id={`answer-points-${index}`}
                        data-testid={`answer-points-${index}`}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        step={1}
                        value={answer.points}
                        onChange={(event) => updateAnswer(index, { points: event.target.value })}
                        placeholder="30"
                        required
                      />
                    </div>
                  </div>

                  <div className="mt-2.5 space-y-1.5">
                    <Label htmlFor={`answer-aliases-${index}`} className="normal-case tracking-normal text-muted-foreground">
                      Alias yang diterima <span className="font-normal text-muted-foreground">(opsional)</span>
                    </Label>
                    <Input
                      id={`answer-aliases-${index}`}
                      data-testid={`answer-aliases-${index}`}
                      value={answer.aliases}
                      onChange={(event) => updateAnswer(index, { aliases: event.target.value })}
                      placeholder="HP, ponsel, telepon genggam"
                    />
                    <p className="text-[0.7rem] text-muted-foreground">
                      Pisahkan dengan koma. Sistem mencocokkan teks persis setelah normalisasi huruf
                      kecil, spasi, dan tanda baca.
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <Button
              type="button"
              variant="outline"
              className="mt-3 w-full border-dashed"
              disabled={answers.length >= MAX_ANSWERS}
              onClick={addAnswer}
              data-testid="add-answer"
            >
              <Plus className="h-4 w-4" />
              Tambah Jawaban
            </Button>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Batal
            </Button>
            <Button type="submit" variant="gold" disabled={saving || noCategories} data-testid="save-question">
              {saving ? "Menyimpan..." : question ? "Simpan Perubahan" : "Simpan Pertanyaan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
