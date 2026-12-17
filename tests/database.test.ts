import "fake-indexeddb/auto";

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  initializeDatabase,
  resetAllData,
  resetInitializationForTests,
} from "@/database/initialize";
import { db } from "@/database/db";
import { SEED_META_KEY } from "@/database/schema";
import { SEED_VERSION } from "@/database/seed";
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from "@/database/repositories/categories-repository";
import {
  commitAction,
  commitStateWithoutAction,
  getGameRoundRecords,
  getNextRoundSnapshot,
  listActionMeta,
  loadGameRecord,
  loadGameWithRounds,
  undoLatestAction,
} from "@/database/repositories/games-repository";
import {
  createQuestion,
  deleteQuestion,
  listQuestionsWithAnswers,
  updateQuestion,
} from "@/database/repositories/questions-repository";
import { startFaceOff } from "@/engine/game-engine";
import { createGameSession } from "@/features/game-setup/game-service";
import {
  downloadQuestionBankFile,
  exportQuestionBank,
  importQuestionBank,
} from "@/features/question-bank/question-bank-service";
import type { GameRecord, GameState } from "@/types";

const setup = {
  teamAName: "Tim A",
  teamBName: "Tim B",
  totalRounds: 1,
  questionIds: ["seed-q-daud"],
};

function asClassicState(state: GameRecord["state"]): GameState {
  if ("mode" in state && state.mode === "competition") {
    throw new Error("Expected classic game state");
  }
  return state as GameState;
}

async function playFaceOff(gameId: string): Promise<GameState> {
  const record = await loadGameRecord(gameId);
  if (!record) throw new Error("Game not found");
  let state = asClassicState(record.state);
  if (state.gameStatus === "READY") {
    const faceOff = startFaceOff(state);
    if (!faceOff.ok) throw new Error(faceOff.error.message);
    state = faceOff.state;
    await commitStateWithoutAction(state);
  }
  return state;
}

async function submitAndConfirm(gameId: string, raw: string): Promise<GameState> {
  const record = await loadGameRecord(gameId);
  if (!record) throw new Error("Game not found");
  const classic = asClassicState(record.state);
  const { submitAnswer, confirmAnswer } = await import("@/engine/game-engine");
  const submitted = submitAnswer(classic, raw);
  if (!submitted.ok) throw new Error(submitted.error.message);
  const confirmed = confirmAnswer(submitted.state);
  if (!confirmed.ok) throw new Error(confirmed.error.message);
  await commitAction({
    previousState: classic,
    nextState: confirmed.state,
    actionType: "CONFIRM_ANSWER",
  });
  return confirmed.state;
}

beforeAll(async () => {
  await initializeDatabase();
});

afterAll(() => {
  db.close();
});

beforeEach(async () => {
  await resetAllData();
});

describe("database bootstrap", () => {
  it("seeds the Bible character quiz bank with 10 answers each", async () => {
    const categories = await listCategories();
    const questions = await listQuestionsWithAnswers();
    expect(categories).toHaveLength(1);
    expect(categories[0]?.id).toBe("seed-cat-bible");
    expect(questions).toHaveLength(10);
    expect(questions.every((question) => question.answers.length === 10)).toBe(true);
    expect(questions.every((question) => question.surveyCount === 100)).toBe(true);
    expect(
      questions.every(
        (question) => question.answers.reduce((total, answer) => total + answer.points, 0) === 100,
      ),
    ).toBe(true);
    expect(questions.some((question) => question.id === "seed-q-daud")).toBe(true);
    expect(questions.some((question) => question.id === "seed-q-travel")).toBe(false);
  });

  it("replaces an older sample bank without deleting game history", async () => {
    const created = await createGameSession(setup);
    await db.categories.clear();
    await db.questions.clear();
    await db.answers.clear();
    await db.categories.add({
      id: "seed-cat-daily",
      name: "Sehari-hari",
      description: "Bank lama",
      createdAt: 1,
      updatedAt: 1,
    });
    await db.questions.add({
      id: "seed-q-travel",
      categoryId: "seed-cat-daily",
      questionText: "Sebutkan sesuatu yang biasa dibawa saat bepergian.",
      surveyCount: 100,
      createdAt: 1,
      updatedAt: 1,
    });
    await db.answers.add({
      id: "seed-a-travel-1",
      questionId: "seed-q-travel",
      answerText: "Handphone",
      aliases: ["HP"],
      points: 30,
      displayOrder: 1,
    });
    await db.meta.put({ key: SEED_META_KEY, value: "1" });

    resetInitializationForTests();
    await initializeDatabase();

    const questions = await listQuestionsWithAnswers();
    expect(questions.map((question) => question.id)).toContain("seed-q-daud");
    expect(questions.some((question) => question.id === "seed-q-travel")).toBe(false);
    expect((await db.meta.get(SEED_META_KEY))?.value).toBe(SEED_VERSION);
    expect(await loadGameRecord(created.gameId)).toBeDefined();
  });

  it("uses version 2 schema with classic and competition tables", () => {
    expect(db.verno).toBe(2);
    expect(db.tables.map((table) => table.name).sort()).toEqual(
      [
        "answers",
        "categories",
        "gameActions",
        "gameRounds",
        "games",
        "memberAnswers",
        "meta",
        "questions",
        "teamMembers",
        "teamQuestions",
        "teams",
        "tieBreakers",
      ].sort(),
    );
  });
});

describe("category repository", () => {
  it("creates, validates, updates and deletes unused categories", async () => {
    const created = await createCategory({ name: "Uji Kategori", description: "Deskripsi" });
    await expect(
      createCategory({ name: "uji kategori", description: "" }),
    ).rejects.toThrow(/sudah ada/);

    const updated = await updateCategory(created.id, {
      name: "Uji Kategori Baru",
      description: "Deskripsi baru",
    });
    expect(updated.name).toBe("Uji Kategori Baru");

    await deleteCategory(created.id);
    const categories = await listCategories();
    expect(categories.some((category) => category.id === created.id)).toBe(false);
  });

  it("refuses to delete a category that still has questions", async () => {
    await expect(deleteCategory("seed-cat-bible")).rejects.toThrow(/masih dipakai/);
  });
});

describe("question repository", () => {
  it("validates minimum answers, positive integer points, and duplicate aliases", async () => {
    const validQuestion = {
      questionText: "Sebutkan benda uji.",
      categoryId: "seed-cat-bible",
      surveyCount: 100,
      answers: [
        { answerText: "Satu", aliases: ["S1"], points: 40 },
        { answerText: "Dua", aliases: [], points: 35 },
        { answerText: "Tiga", aliases: [], points: 25 },
      ],
    };

    await expect(
      createQuestion({
        ...validQuestion,
        answers: validQuestion.answers.slice(0, 2),
      }),
    ).rejects.toThrow(/Minimal 3 jawaban/);

    await expect(
      createQuestion({
        ...validQuestion,
        answers: validQuestion.answers.map((answer, index) =>
          index === 0 ? { ...answer, points: 0 } : answer,
        ),
      }),
    ).rejects.toThrow(/positif/);

    await expect(
      createQuestion({
        ...validQuestion,
        answers: validQuestion.answers.map((answer, index) =>
          index === 1 ? { ...answer, aliases: ["s1"] } : answer,
        ),
      }),
    ).rejects.toThrow(/bentrok/);

    const created = await createQuestion(validQuestion);
    expect(created.answers.map((answer) => answer.displayOrder)).toEqual([1, 2, 3]);
    expect(created.answers[0]?.aliases).toEqual(["S1"]);
  });

  it("edits questions and answers and deletes them", async () => {
    const created = await createQuestion({
      questionText: "Soal untuk diedit.",
      categoryId: "seed-cat-bible",
      surveyCount: 50,
      answers: [
        { answerText: "A", aliases: [], points: 50 },
        { answerText: "B", aliases: [], points: 30 },
        { answerText: "C", aliases: [], points: 20 },
      ],
    });

    const updated = await updateQuestion(created.id, {
      questionText: "Soal sesudah diedit.",
      categoryId: "seed-cat-bible",
      surveyCount: 50,
      answers: [
        { answerText: "A", aliases: ["AA"], points: 60 },
        { answerText: "B", aliases: [], points: 25 },
        { answerText: "D", aliases: [], points: 15 },
      ],
    });
    expect(updated.questionText).toBe("Soal sesudah diedit.");
    const found = await listQuestionsWithAnswers();
    expect(found.find((question) => question.id === created.id)?.answers.map((a) => a.answerText)).toEqual([
      "A",
      "B",
      "D",
    ]);

    await deleteQuestion(created.id);
    expect((await listQuestionsWithAnswers()).some((question) => question.id === created.id)).toBe(false);
  });

  it("exports and re-imports the question bank without losing aliases", async () => {
    const exported = await exportQuestionBank();
    const before = await listQuestionsWithAnswers();
    expect(exported.version).toBe(1);
    expect(exported.questions.length).toBe(before.length);

    // Add a category and a question from the exported file.
    const payload = JSON.parse(JSON.stringify(exported));
    payload.categories.push({ name: "Kategori Impor", description: "Dari file" });
    payload.questions.push({
      questionText: "Pertanyaan hasil impor?",
      surveyCount: 80,
      categoryName: "Kategori Impor",
      answers: [
        { answerText: "Jawaban Satu", aliases: ["S1"], points: 50, displayOrder: 1 },
        { answerText: "Jawaban Dua", aliases: ["S2"], points: 30, displayOrder: 2 },
        { answerText: "Jawaban Tiga", aliases: [], points: 20, displayOrder: 3 },
      ],
    });

    const summary = await importQuestionBank(payload, db);
    expect(summary.questionsImported).toBe(payload.questions.length);
    expect(summary.skipped).toEqual([]);
    expect(summary.categoriesCreated).toBe(1);
    const questionsAfter = await listQuestionsWithAnswers();
    const imported = questionsAfter.find((q) => q.questionText === "Pertanyaan hasil impor?");
    expect(imported?.categoryName).toBe("Kategori Impor");
    expect(imported?.answers[0]?.aliases).toEqual(["S1"]);

    // Invalid files are rejected by the schema before any write.
    await expect(importQuestionBank({ version: 1, questions: [] })).rejects.toThrow();
  });

  it("supports the download helper in a DOM environment", async () => {
    const payload = await exportQuestionBank();
    const createObjectURL = vi.fn(() => "blob:test");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: revokeObjectURL, configurable: true });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);

    downloadQuestionBankFile(payload);
    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(revokeObjectURL).toHaveBeenCalledOnce();
  });
});

describe("game persistence", () => {
  it("creates a game with immutable question snapshots and initial rounds", async () => {
    const created = await createGameSession(setup);
    const loaded = await loadGameWithRounds(created.gameId);
    expect(loaded).toBeDefined();
    expect(loaded?.game.status).toBe("READY");
    expect(loaded?.rounds).toHaveLength(1);
    expect(loaded?.rounds[0]?.answerSnapshots[0]).toMatchObject({
      answerText: "Mengalahkan Goliat",
      points: 26,
    });

    // Mutate the Question Bank after the game was created.
    const question = (await listQuestionsWithAnswers()).find((q) => q.id === "seed-q-daud")!;
    await updateQuestion("seed-q-daud", {
      questionText: "Teks baru yang tidak boleh memengaruhi game.",
      categoryId: question.categoryId,
      surveyCount: 1,
      answers: [
        { answerText: "Baru 1", aliases: ["B1"], points: 1 },
        { answerText: "Baru 2", aliases: [], points: 1 },
        { answerText: "Baru 3", aliases: [], points: 1 },
      ],
    });

    const afterMutation = await loadGameWithRounds(created.gameId);
    expect(asClassicState(afterMutation!.game.state).currentQuestion.questionText).toBe(
      "Sebutkan 1 kata kunci yang paling menggambarkan sosok Daud!",
    );
    expect(afterMutation?.rounds[0]?.answerSnapshots.map((answer) => answer.answerText)).toContain(
      "Mengalahkan Goliat",
    );

    // Even deleting the source question leaves the game snapshot intact.
    await deleteQuestion("seed-q-daud");
    const afterDelete = await loadGameWithRounds(created.gameId);
    expect(asClassicState(afterDelete!.game.state).answers[0]?.answerText).toBe("Mengalahkan Goliat");
  });

  it("persists every action, enforces scoring rules, and survives a reload", async () => {
    const created = await createGameSession(setup);
    let state = await playFaceOff(created.gameId);
    expect(state.gameStatus).toBe("FACE_OFF");

    state = await submitAndConfirm(created.gameId, "Lawan Goliat");
    expect(state.faceOffAnswers).toHaveLength(1);
    state = await submitAndConfirm(created.gameId, "Gembala Domba");

    // Face off winner starts Main Play.
    const recordAfterFaceOff = await loadGameRecord(created.gameId);
    const faceOffState = asClassicState(recordAfterFaceOff!.state);
    const { startMainPlay } = await import("@/engine/game-engine");
    const main = startMainPlay(faceOffState);
    expect(main.ok).toBe(true);
    if (!main.ok) return;
    await commitAction({
      previousState: faceOffState,
      nextState: main.state,
      actionType: "START_MAIN_PLAY",
    });
    state = main.state;
    expect(state.gameStatus).toBe("MAIN_PLAY");

    state = await submitAndConfirm(created.gameId, "Raja Israel");
    expect(state.roundPoints).toBe(58);
    expect((await loadGameRecord(created.gameId))?.teamAScore).toBe(0);

    // Third strike -> steal. Use direct engine actions on the persisted state.
    const { addStrike, confirmAnswer, submitAnswer, awardRoundPoints } = await import(
      "@/engine/game-engine"
    );
    for (let index = 0; index < 3; index += 1) {
      const before = asClassicState((await loadGameRecord(created.gameId))!.state);
      const struck = addStrike(before);
      if (!struck.ok) throw new Error(struck.error.message);
      await commitAction({
        previousState: before,
        nextState: struck.state,
        actionType: "ADD_STRIKE",
      });
      state = struck.state;
    }
    expect(state.gameStatus).toBe("STEAL");
    expect(state.stealTeamId).toBe("team-b");

    const submitted = submitAnswer(state, "Ketapel");
    expect(submitted.ok).toBe(true);
    if (!submitted.ok) return;
    const confirmed = confirmAnswer(submitted.state);
    expect(confirmed.ok).toBe(true);
    if (!confirmed.ok) return;
    await commitAction({
      previousState: state,
      nextState: confirmed.state,
      actionType: "CONFIRM_ANSWER",
    });
    state = confirmed.state;
    expect(state.gameStatus).toBe("ROUND_COMPLETED");
    expect(state.roundWinnerId).toBe("team-b");
    expect(state.roundPoints).toBe(66);

    const persistedBeforeAward = await loadGameRecord(created.gameId);
    expect(persistedBeforeAward?.teamAScore).toBe(0);
    expect(persistedBeforeAward?.teamBScore).toBe(0);
    expect(persistedBeforeAward?.status).toBe("ROUND_COMPLETED");

    const awarded = awardRoundPoints(state);
    expect(awarded.ok).toBe(true);
    if (!awarded.ok) return;
    await commitAction({
      previousState: state,
      nextState: awarded.state,
      actionType: "AWARD_ROUND_POINTS",
    });

    const reloaded = await loadGameWithRounds(created.gameId);
    expect(reloaded?.game.teamBScore).toBe(66);
    expect(reloaded?.game.teamAScore).toBe(0);
    expect(reloaded?.rounds[0]?.roundPoints).toBe(66);
    expect(reloaded?.rounds[0]?.winnerTeamId).toBe("team-b");
    expect(reloaded?.rounds[0]?.roundAwarded).toBe(true);
    expect(reloaded?.rounds[0]?.status).toBe("completed");

    // Action stack is persisted.
    const actions = await listActionMeta(created.gameId);
    expect(actions.map((action) => action.actionType)).toContain("AWARD_ROUND_POINTS");

    // Final nextRound transitions to GAME_COMPLETED and sets finishedAt.
    const { nextRound } = await import("@/engine/game-engine");
    const final = nextRound(awarded.state);
    expect(final.ok).toBe(true);
    if (!final.ok) return;
    await commitAction({
      previousState: awarded.state,
      nextState: final.state,
      actionType: "NEXT_ROUND",
    });
    const finished = await loadGameRecord(created.gameId);
    expect(finished?.status).toBe("GAME_COMPLETED");
    expect(finished?.finishedAt).toBeTypeOf("number");
  });

  it("undoes the last action atomically, including score awards", async () => {
    const created = await createGameSession(setup);
    await playFaceOff(created.gameId);
    await submitAndConfirm(created.gameId, "Lawan Goliat");
    await submitAndConfirm(created.gameId, "Gembala Domba");

    expect(asClassicState((await loadGameRecord(created.gameId))!.state).faceOffAnswers).toHaveLength(2);
    const undo = await undoLatestAction(created.gameId);
    expect(asClassicState(undo!.state).faceOffAnswers).toHaveLength(1);
    expect(asClassicState(undo!.state).revealedAnswerIds).toEqual(["seed-a-daud-1"]);

    const reloaded = await loadGameRecord(created.gameId);
    expect(asClassicState(reloaded!.state).faceOffAnswers).toHaveLength(1);
    expect(asClassicState(reloaded!.state).revealedAnswerIds).toEqual(["seed-a-daud-1"]);
    expect((await listActionMeta(created.gameId)).some((a) => a.id === undo?.removedAction.id)).toBe(
      false,
    );

    // Undo the first answer, then the empty stack returns null.
    const secondUndo = await undoLatestAction(created.gameId);
    expect(asClassicState(secondUndo!.state).faceOffAnswers).toHaveLength(0);
    expect(asClassicState(secondUndo!.state).revealedAnswerIds).toEqual([]);
    await expect(undoLatestAction(created.gameId)).resolves.toBeNull();
  });

  it("loads the next round snapshot and rejects mismatched round numbers", async () => {
    const created = await createGameSession({
      ...setup,
      totalRounds: 2,
      questionIds: ["seed-q-daud", "seed-q-salomo"],
    });
    const next = await getNextRoundSnapshot(created.gameId, 2);
    expect(next?.roundNumber).toBe(2);
    expect(next?.question.categoryName).toBe("Tokoh Alkitab");
    expect(await getNextRoundSnapshot(created.gameId, 3)).toBeUndefined();

    const rounds = await getGameRoundRecords(created.gameId);
    expect(rounds.map((round) => round.status)).toEqual(["pending", "pending"]);
  });
});
