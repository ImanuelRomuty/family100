/**
 * IndexedDB schema migrations.
 *
 * Version 1 is the MVP schema. When a later release changes tables or indexes,
 * add a new block to Family100Database (version(2).stores(...).upgrade(...))
 * and keep the old version definition so existing browsers upgrade in place.
 */
export const DB_VERSION = 1;

export const STORE_SCHEMA: Record<string, string> = {
  categories: "id, name",
  questions: "id, categoryId, updatedAt",
  answers: "id, questionId, [questionId+displayOrder]",
  games: "id, status, createdAt, updatedAt",
  gameRounds: "id, gameId, [gameId+roundNumber], status",
  gameActions: "id, gameId, [gameId+createdAt], actionType",
  meta: "key",
};
