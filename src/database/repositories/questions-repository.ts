import { normalizeAnswerText } from "@/engine/answer-matcher";
import { db as defaultDb } from "@/database/db";
import type { Family100Database } from "@/database/schema";
import { AppError } from "@/lib/errors";
import { createId } from "@/lib/id";
import type { Answer, Category, Question, QuestionWithAnswers } from "@/types";
import {
  questionFormSchema,
  type QuestionFormInput,
  type QuestionFormOutput,
} from "@/validations/question";

function cleanAliases(aliases: string[]): string[] {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of aliases) {
    const alias = raw.trim();
    const key = normalizeAnswerText(alias);
    if (!alias || !key || seen.has(key)) continue;
    seen.add(key);
    cleaned.push(alias);
  }
  return cleaned;
}

function normalizeQuestionInput(input: QuestionFormInput | QuestionFormOutput): QuestionFormOutput {
  const parsed = questionFormSchema.parse(input);
  return {
    ...parsed,
    answers: parsed.answers.map((answer) => ({
      ...answer,
      aliases: cleanAliases(answer.aliases),
    })),
  };
}

export async function listQuestionsWithAnswers(
  database: Family100Database = defaultDb,
): Promise<QuestionWithAnswers[]> {
  const [questions, answers, categories] = await Promise.all([
    database.questions.toArray(),
    database.answers.toArray(),
    database.categories.toArray(),
  ]);

  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  const answersByQuestion = new Map<string, Answer[]>();

  for (const answer of answers) {
    const bucket = answersByQuestion.get(answer.questionId) ?? [];
    bucket.push(answer);
    answersByQuestion.set(answer.questionId, bucket);
  }

  return questions
    .map((question) => ({
      ...question,
      categoryName: categoryNames.get(question.categoryId),
      answers: (answersByQuestion.get(question.id) ?? []).sort(
        (a, b) => a.displayOrder - b.displayOrder,
      ),
    }))
    .sort(
      (a, b) =>
        b.updatedAt - a.updatedAt || a.questionText.localeCompare(b.questionText, "id-ID"),
    );
}

export async function getQuestionWithAnswers(
  id: string,
  database: Family100Database = defaultDb,
): Promise<QuestionWithAnswers | undefined> {
  const question = await database.questions.get(id);
  if (!question) return undefined;
  const [answers, category] = await Promise.all([
    database.answers.where("questionId").equals(id).sortBy("displayOrder"),
    database.categories.get(question.categoryId),
  ]);
  return { ...question, answers, categoryName: category?.name };
}

export async function getQuestionsWithAnswersByIds(
  ids: string[],
  database: Family100Database = defaultDb,
): Promise<QuestionWithAnswers[]> {
  if (ids.length === 0) return [];
  const [questions, answers, categories] = await Promise.all([
    database.questions.where("id").anyOf(ids).toArray(),
    database.answers.where("questionId").anyOf(ids).toArray(),
    database.categories.toArray(),
  ]);

  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  const byQuestion = new Map(ids.map((id) => [id, [] as Answer[]]));
  for (const answer of answers) {
    byQuestion.get(answer.questionId)?.push(answer);
  }

  const questionById = new Map(questions.map((question) => [question.id, question]));
  return ids.flatMap((id) => {
    const question = questionById.get(id);
    if (!question) return [];
    return [
      {
        ...question,
        categoryName: categoryNames.get(question.categoryId),
        answers: (byQuestion.get(id) ?? []).sort((a, b) => a.displayOrder - b.displayOrder),
      },
    ];
  });
}

export async function createQuestion(
  input: QuestionFormInput | QuestionFormOutput,
  database: Family100Database = defaultDb,
): Promise<QuestionWithAnswers> {
  const data = normalizeQuestionInput(input);
  const category = await database.categories.get(data.categoryId);
  if (!category) {
    throw new AppError("Kategori yang dipilih tidak ditemukan.", "CATEGORY_NOT_FOUND");
  }

  const now = Date.now();
  const question: Question = {
    id: createId("q"),
    categoryId: data.categoryId,
    questionText: data.questionText,
    surveyCount: data.surveyCount,
    createdAt: now,
    updatedAt: now,
  };

  const answers: Answer[] = data.answers.map((answer, index) => ({
    id: createId("a"),
    questionId: question.id,
    answerText: answer.answerText,
    aliases: answer.aliases,
    points: answer.points,
    displayOrder: index + 1,
  }));

  await database.transaction(
    "rw",
    database.questions,
    database.answers,
    async () => {
      await database.questions.add(question);
      await database.answers.bulkAdd(answers);
    },
  );

  return { ...question, answers, categoryName: category.name };
}

export async function updateQuestion(
  id: string,
  input: QuestionFormInput | QuestionFormOutput,
  database: Family100Database = defaultDb,
): Promise<QuestionWithAnswers> {
  const data = normalizeQuestionInput(input);
  const existing = await database.questions.get(id);
  if (!existing) {
    throw new AppError("Pertanyaan tidak ditemukan.", "QUESTION_NOT_FOUND");
  }

  const category = await database.categories.get(data.categoryId);
  if (!category) {
    throw new AppError("Kategori yang dipilih tidak ditemukan.", "CATEGORY_NOT_FOUND");
  }

  const updated: Question = {
    ...existing,
    categoryId: data.categoryId,
    questionText: data.questionText,
    surveyCount: data.surveyCount,
    updatedAt: Date.now(),
  };

  const answers: Answer[] = data.answers.map((answer, index) => ({
    id: createId("a"),
    questionId: id,
    answerText: answer.answerText,
    aliases: answer.aliases,
    points: answer.points,
    displayOrder: index + 1,
  }));

  await database.transaction(
    "rw",
    database.questions,
    database.answers,
    async () => {
      await database.questions.put(updated);
      await database.answers.where("questionId").equals(id).delete();
      await database.answers.bulkAdd(answers);
    },
  );

  return { ...updated, answers, categoryName: category.name };
}

export async function deleteQuestion(
  id: string,
  database: Family100Database = defaultDb,
): Promise<void> {
  const existing = await database.questions.get(id);
  if (!existing) {
    throw new AppError("Pertanyaan tidak ditemukan.", "QUESTION_NOT_FOUND");
  }

  await database.transaction(
    "rw",
    database.questions,
    database.answers,
    async () => {
      await database.answers.where("questionId").equals(id).delete();
      await database.questions.delete(id);
    },
  );
}

export function toQuestionFormValues(question: QuestionWithAnswers): QuestionFormInput {
  return {
    questionText: question.questionText,
    categoryId: question.categoryId,
    surveyCount: question.surveyCount,
    answers: question.answers
      .slice()
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((answer) => ({
        answerText: answer.answerText,
        aliases: [...answer.aliases],
        points: answer.points,
      })),
  };
}

export type CategoryMap = Map<string, Category>;
