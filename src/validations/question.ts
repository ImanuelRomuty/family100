import { z } from "zod";

import { MAX_ANSWERS, MIN_ANSWERS } from "@/engine/game-rules";
import { normalizeAnswerText } from "@/engine/answer-matcher";

const trimmedText = (label: string, max: number) =>
  z
    .string({ error: `${label} wajib diisi.` })
    .trim()
    .min(1, `${label} wajib diisi.`)
    .max(max, `${label} maksimal ${max} karakter.`);

export const categoryNameSchema = trimmedText("Nama kategori", 40);
export const categoryDescriptionSchema = z
  .string()
  .trim()
  .max(160, "Deskripsi kategori maksimal 160 karakter.")
  .default("");

export const categoryFormSchema = z.object({
  name: categoryNameSchema,
  description: categoryDescriptionSchema,
});
export type CategoryFormValues = z.input<typeof categoryFormSchema>;
export type CategoryFormOutput = z.output<typeof categoryFormSchema>;

export const answerDraftSchema = z.object({
  id: z.string().min(1).optional(),
  answerText: trimmedText("Teks jawaban", 120),
  aliases: z
    .array(trimmedText("Alias", 80))
    .max(20, "Maksimal 20 alias untuk satu jawaban.")
    .default([]),
  points: z
    .number({ error: "Poin harus berupa angka." })
    .int("Poin harus bilangan bulat.")
    .positive("Poin harus bilangan bulat positif."),
});

export type AnswerDraftInput = z.input<typeof answerDraftSchema>;
export type AnswerDraftOutput = z.output<typeof answerDraftSchema>;

type AnswerLike = {
  answerText: string;
  aliases: string[];
};

/**
 * Canonical answers and aliases must be unambiguous inside one question.
 * An answer may repeat its own canonical text as an alias; it just is a no-op.
 */
export function addAnswerUniquenessIssues(
  answers: AnswerLike[],
  ctx: z.RefinementCtx,
  pathPrefix: Array<string | number> = ["answers"],
) {
  const owners = new Map<string, number>();

  answers.forEach((answer, index) => {
    const keys = [answer.answerText, ...(answer.aliases ?? [])]
      .map(normalizeAnswerText)
      .filter(Boolean);
    const uniqueKeys = new Set(keys);

    for (const key of uniqueKeys) {
      const owner = owners.get(key);
      if (owner !== undefined && owner !== index) {
        ctx.addIssue({
          code: "custom",
          message: `Jawaban/alias "${answer.answerText}" bentrok dengan jawaban lain dalam pertanyaan ini.`,
          path: [...pathPrefix, index, "answerText"],
        });
      } else {
        owners.set(key, index);
      }
    }
  });
}

export const questionFormSchema = z
  .object({
    questionText: trimmedText("Pertanyaan", 280),
    categoryId: z.string({ error: "Kategori wajib dipilih." }).trim().min(1, "Kategori wajib dipilih."),
    surveyCount: z
      .number({ error: "Jumlah responden harus berupa angka." })
      .int("Jumlah responden harus bilangan bulat.")
      .min(0, "Jumlah responden tidak boleh negatif."),
    answers: z
      .array(answerDraftSchema)
      .min(MIN_ANSWERS, `Minimal ${MIN_ANSWERS} jawaban untuk satu pertanyaan.`)
      .max(MAX_ANSWERS, `Maksimal ${MAX_ANSWERS} jawaban untuk satu pertanyaan.`),
  })
  .superRefine((value, ctx) => addAnswerUniquenessIssues(value.answers, ctx));

export type QuestionFormInput = z.input<typeof questionFormSchema>;
export type QuestionFormOutput = z.output<typeof questionFormSchema>;

const importedAnswerSchema = z.object({
  answerText: trimmedText("Teks jawaban", 120),
  aliases: z.array(trimmedText("Alias", 80)).max(20).default([]),
  points: z.number().int().positive(),
  displayOrder: z.number().int().nonnegative().optional(),
});

const importedQuestionBaseSchema = z
  .object({
    questionText: trimmedText("Pertanyaan", 280),
    surveyCount: z.number().int().min(0).default(0),
    categoryName: trimmedText("Nama kategori", 40),
    answers: z
      .array(importedAnswerSchema)
      .min(MIN_ANSWERS, `Minimal ${MIN_ANSWERS} jawaban untuk satu pertanyaan.`)
      .max(MAX_ANSWERS, `Maksimal ${MAX_ANSWERS} jawaban untuk satu pertanyaan.`),
  })
  .superRefine((value, ctx) => addAnswerUniquenessIssues(value.answers, ctx));

export const questionBankExportSchema = z.object({
  version: z.literal(1).default(1),
  exportedAt: z.string().optional(),
  categories: z
    .array(
      z.object({
        name: categoryNameSchema,
        description: z.string().trim().max(160).default(""),
      }),
    )
    .default([]),
  questions: z.array(importedQuestionBaseSchema).min(1, "File tidak berisi pertanyaan."),
});

export type QuestionBankExportInput = z.input<typeof questionBankExportSchema>;
export type QuestionBankExportOutput = z.output<typeof questionBankExportSchema>;
