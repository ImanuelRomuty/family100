import { db as defaultDb } from "@/database/db";
import type { Family100Database } from "@/database/schema";
import { AppError } from "@/lib/errors";
import { createId } from "@/lib/id";
import type { Category } from "@/types";
import { categoryFormSchema } from "@/validations/question";

function nameKey(name: string): string {
  return name.trim().toLocaleLowerCase("id-ID");
}

export async function listCategories(
  database: Family100Database = defaultDb,
): Promise<Category[]> {
  const categories = await database.categories.toArray();
  return categories.sort((a, b) => a.name.localeCompare(b.name, "id-ID"));
}

export async function getCategoryById(
  id: string,
  database: Family100Database = defaultDb,
): Promise<Category | undefined> {
  return database.categories.get(id);
}

export async function findCategoryByName(
  name: string,
  database: Family100Database = defaultDb,
): Promise<Category | undefined> {
  const key = nameKey(name);
  const categories = await database.categories.toArray();
  return categories.find((category) => nameKey(category.name) === key);
}

export async function createCategory(
  input: unknown,
  database: Family100Database = defaultDb,
): Promise<Category> {
  const data = categoryFormSchema.parse(input);
  const existing = await findCategoryByName(data.name, database);
  if (existing) {
    throw new AppError(`Kategori "${existing.name}" sudah ada.`, "CATEGORY_EXISTS");
  }

  const now = Date.now();
  const category: Category = {
    id: createId("cat"),
    name: data.name,
    description: data.description ?? "",
    createdAt: now,
    updatedAt: now,
  };

  await database.categories.add(category);
  return category;
}

export async function updateCategory(
  id: string,
  input: unknown,
  database: Family100Database = defaultDb,
): Promise<Category> {
  const data = categoryFormSchema.parse(input);
  const existing = await database.categories.get(id);
  if (!existing) {
    throw new AppError("Kategori tidak ditemukan.", "CATEGORY_NOT_FOUND");
  }

  const duplicate = await findCategoryByName(data.name, database);
  if (duplicate && duplicate.id !== id) {
    throw new AppError(`Kategori "${duplicate.name}" sudah ada.`, "CATEGORY_EXISTS");
  }

  const updated: Category = {
    ...existing,
    name: data.name,
    description: data.description ?? "",
    updatedAt: Date.now(),
  };

  await database.categories.put(updated);
  return updated;
}

export async function deleteCategory(
  id: string,
  database: Family100Database = defaultDb,
): Promise<void> {
  const existing = await database.categories.get(id);
  if (!existing) {
    throw new AppError("Kategori tidak ditemukan.", "CATEGORY_NOT_FOUND");
  }

  const questionCount = await database.questions.where("categoryId").equals(id).count();
  if (questionCount > 0) {
    throw new AppError(
      `Kategori "${existing.name}" masih dipakai oleh ${questionCount} pertanyaan. Pindahkan atau hapus pertanyaannya terlebih dahulu.`,
      "CATEGORY_IN_USE",
    );
  }

  await database.categories.delete(id);
}

export async function getCategoryUsageCounts(
  database: Family100Database = defaultDb,
): Promise<Record<string, number>> {
  const questions = await database.questions.toArray();
  return questions.reduce<Record<string, number>>((counts, question) => {
    counts[question.categoryId] = (counts[question.categoryId] ?? 0) + 1;
    return counts;
  }, {});
}
