"use client";

import { useLiveQuery } from "dexie-react-hooks";

import {
  getCategoryUsageCounts,
  listCategories,
} from "@/database/repositories/categories-repository";
import { listQuestionsWithAnswers } from "@/database/repositories/questions-repository";

export function useCategories() {
  return useLiveQuery(() => listCategories(), []);
}

export function useQuestionBank() {
  return useLiveQuery(() => listQuestionsWithAnswers(), []);
}

export function useCategoryUsage() {
  return useLiveQuery(() => getCategoryUsageCounts(), []);
}
