/**
 * IndexedDB schema migrations.
 *
 * Version 1 — Classic MVP (games + gameRounds + gameActions + question bank).
 * Version 2 — Dual mode: competition tables added; existing game rows wiped
 *             (question bank preserved) so Classic and Competition start clean.
 */
export const DB_VERSION = 2;

export const V1_STORE_SCHEMA: Record<string, string> = {
  categories: "id, name",
  questions: "id, categoryId, updatedAt",
  answers: "id, questionId, [questionId+displayOrder]",
  games: "id, status, createdAt, updatedAt",
  gameRounds: "id, gameId, [gameId+roundNumber], status",
  gameActions: "id, gameId, [gameId+createdAt], actionType",
  meta: "key",
};

export const STORE_SCHEMA: Record<string, string> = {
  categories: "id, name",
  questions: "id, categoryId, updatedAt",
  answers: "id, questionId, [questionId+displayOrder]",
  games: "id, mode, status, createdAt, updatedAt",
  gameRounds: "id, gameId, [gameId+roundNumber], status",
  gameActions: "id, gameId, [gameId+createdAt], actionType",
  teams: "id, gameId, [gameId+teamOrder]",
  teamMembers: "id, teamId, [teamId+memberOrder]",
  teamQuestions: "id, gameRoundId, teamId, [gameRoundId+teamId+questionOrder], status",
  memberAnswers: "id, teamQuestionId, memberId, [teamQuestionId+answerOrder], validationStatus",
  tieBreakers: "id, gameRoundId, status",
  meta: "key",
};
