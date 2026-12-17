import { db as defaultDb } from "@/database/db";
import type { Family100Database } from "@/database/schema";
import {
  createCategory,
  findCategoryByName,
  listCategories,
} from "@/database/repositories/categories-repository";
import {
  createQuestion,
  listQuestionsWithAnswers,
} from "@/database/repositories/questions-repository";
import type {
  Category,
  ImportSummary,
  QuestionBankExport,
  QuestionWithAnswers,
} from "@/types";
import {
  questionBankExportSchema,
  type QuestionBankExportOutput,
} from "@/validations/question";

export function buildQuestionBankExport(
  categories: Category[],
  questions: QuestionWithAnswers[],
): QuestionBankExport {
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    categories: categories.map((category) => ({
      name: category.name,
      description: category.description,
    })),
    questions: questions.map((question) => ({
      questionText: question.questionText,
      surveyCount: question.surveyCount,
      categoryName: categoryNames.get(question.categoryId) ?? "Tanpa Kategori",
      answers: question.answers
        .slice()
        .sort((a, b) => a.displayOrder - b.displayOrder)
        .map((answer) => ({
          answerText: answer.answerText,
          aliases: [...answer.aliases],
          points: answer.points,
          displayOrder: answer.displayOrder,
        })),
    })),
  };
}

export async function exportQuestionBank(
  database: Family100Database = defaultDb,
): Promise<QuestionBankExport> {
  const [categories, questions] = await Promise.all([
    listCategories(database),
    listQuestionsWithAnswers(database),
  ]);
  return buildQuestionBankExport(categories, questions);
}

interface ImportResult extends ImportSummary {
  categoryNames: string[];
}

/**
 * Imports a file previously produced by Export Questions (or the same JSON
 * shape). Categories are matched by case-insensitive name. Invalid questions
 * are skipped and reported rather than aborting the whole import.
 */
export async function importQuestionBank(
  input: unknown,
  database: Family100Database = defaultDb,
): Promise<ImportSummary> {
  const payload: QuestionBankExportOutput = parseQuestionBankForImport(input);

  let categoriesCreated = 0;
  let categoriesReused = 0;
  let questionsImported = 0;
  const skipped: ImportSummary["skipped"] = [];

  const knownCategories = new Map<string, string>();
  let existingCategories: Category[];
  try {
    existingCategories = await listCategories(database);
  } catch (error) {
    throw error;
  }
  for (const category of existingCategories) {
    knownCategories.set(category.name.trim().toLocaleLowerCase("id-ID"), category.id);
  }

  const ensureCategory = async (name: string, description: string) => {
    const key = name.trim().toLocaleLowerCase("id-ID");
    const known = knownCategories.get(key);
    if (known) return known;
    const found = await findCategoryByName(name, database);
    if (found) {
      knownCategories.set(key, found.id);
      return found.id;
    }
    const created = await createCategory({ name, description }, database);
    knownCategories.set(key, created.id);
    return created.id;
  };

  for (const category of payload.categories) {
    const key = category.name.trim().toLocaleLowerCase("id-ID");
    if (knownCategories.has(key)) {
      categoriesReused += 1;
    } else {
      await ensureCategory(category.name, category.description);
      categoriesCreated += 1;
    }
  }

  for (let index = 0; index < payload.questions.length; index += 1) {
    const item = payload.questions[index];
    if (!item) continue;

    try {
      const categoryKey = item.categoryName.trim().toLocaleLowerCase("id-ID");
      let categoryId = knownCategories.get(categoryKey);
      if (!categoryId) {
        categoryId = await ensureCategory(
          item.categoryName,
          `Diimpor dari file bank soal (${item.categoryName}).`,
        );
        categoriesCreated += 1;
      }

      const sortedAnswers = item.answers
        .slice()
        .sort(
          (a, b) =>
            (a.displayOrder ?? Number.MAX_SAFE_INTEGER) -
            (b.displayOrder ?? Number.MAX_SAFE_INTEGER),
        )
        .map((answer) => ({
          answerText: answer.answerText,
          aliases: [...answer.aliases].filter((alias) => alias.trim().length > 0),
          points: answer.points,
        }));

      await createQuestion(
        {
          questionText: item.questionText,
          categoryId,
          surveyCount: item.surveyCount,
          answers: sortedAnswers,
        },
        database,
      );
      questionsImported += 1;
    } catch (error) {
      skipped.push({
        index: index + 1,
        reason: error instanceof Error ? error.message : "Pertanyaan tidak valid.",
      });
    }
  }

  return {
    categoriesCreated,
    categoriesReused,
    questionsImported,
    skipped,
  };
}

export function parseQuestionBankForImport(input: unknown): QuestionBankExportOutput {
  return questionBankExportSchema.parse(input);
}

export function downloadQuestionBankFile(payload: QuestionBankExport): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `family100-bank-soal-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export type { ImportResult };
