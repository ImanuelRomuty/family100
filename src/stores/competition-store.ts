"use client";

import { create } from "zustand";

import * as engine from "@/engine/competition";
import {
  commitAnyAction,
  commitStateWithoutAction,
  listActionMeta,
  loadGameRecord,
  undoLatestAction,
} from "@/database/repositories/games-repository";
import { getErrorMessage } from "@/lib/errors";
import {
  publishStateChanged,
  rememberAppliedAction,
  shouldApplySyncAction,
} from "@/lib/game-sync";
import type {
  CompetitionActionType,
  CompetitionEngineEvent,
  CompetitionGameState,
  GameActionMeta,
} from "@/types";

export type CompetitionActionResult =
  | { ok: true; state: CompetitionGameState; events: CompetitionEngineEvent[] }
  | { ok: false; error: { code: string; message: string } };

interface CompetitionStore {
  gameId: string | null;
  game: CompetitionGameState | null;
  actionHistory: GameActionMeta[];
  loading: boolean;
  hydrated: boolean;
  busy: boolean;
  error: string | null;
  role: "judge" | "display";

  hydrateGame: (gameId: string, options?: { role?: "judge" | "display" }) => Promise<void>;
  refreshGame: (actionId?: string) => Promise<void>;
  resetGame: () => void;

  submitMemberAnswer: (text: string) => Promise<CompetitionActionResult>;
  editMemberAnswer: (answerId: string, text: string) => Promise<CompetitionActionResult>;
  startValidation: () => Promise<CompetitionActionResult>;
  acceptAnswer: (memberAnswerId: string, matchedAnswerId: string) => Promise<CompetitionActionResult>;
  rejectAnswer: (memberAnswerId: string) => Promise<CompetitionActionResult>;
  manualOverride: (memberAnswerId: string, matchedAnswerId: string) => Promise<CompetitionActionResult>;
  revealAnswers: () => Promise<CompetitionActionResult>;
  saveQuestionScore: () => Promise<CompetitionActionResult>;
  advanceAfterScore: () => Promise<CompetitionActionResult>;
  startTieBreaker: (input: Parameters<typeof engine.startTieBreaker>[1]) => Promise<CompetitionActionResult>;
  submitTieAnswer: (text: string) => Promise<CompetitionActionResult>;
  acceptTieAnswer: (answerId: string, matchedAnswerId: string) => Promise<CompetitionActionResult>;
  rejectTieAnswer: (answerId: string) => Promise<CompetitionActionResult>;
  overrideTieAnswer: (answerId: string, matchedAnswerId: string) => Promise<CompetitionActionResult>;
  revealTieAnswers: () => Promise<CompetitionActionResult>;
  completeTieBreaker: () => Promise<CompetitionActionResult>;
  selectQualifiedTeams: (teamIds: string[]) => Promise<CompetitionActionResult>;
  createNextRound: (input: Parameters<typeof engine.createNextRound>[1]) => Promise<CompetitionActionResult>;
  finishGame: () => Promise<CompetitionActionResult>;
  pauseGame: () => Promise<CompetitionActionResult>;
  resumeGame: () => Promise<CompetitionActionResult>;
  undoLastAction: () => Promise<CompetitionActionResult>;
  clearError: () => void;
}

function failure(code: string, message: string): CompetitionActionResult {
  return { ok: false, error: { code, message } };
}

export const useCompetitionStore = create<CompetitionStore>()((set, get) => {
  function guard(): CompetitionActionResult | null {
    const game = get().game;
    if (!game) return failure("GAME_NOT_LOADED", "Permainan belum dimuat.");
    if (get().loading) return failure("GAME_LOADING", "Permainan masih dimuat.");
    if (get().busy) return failure("SYSTEM_BUSY", "Masih memproses aksi sebelumnya.");
    if (game.gameStatus === "PAUSED") {
      return failure("GAME_PAUSED", "Permainan sedang dijeda.");
    }
    if (game.gameStatus === "GAME_COMPLETED") {
      return failure("GAME_COMPLETED", "Permainan sudah selesai.");
    }
    if (get().role === "display") {
      return failure("DISPLAY_READ_ONLY", "Public Display tidak dapat mengubah permainan.");
    }
    return null;
  }

  async function persist(
    previous: CompetitionGameState,
    result: { ok: true; state: CompetitionGameState; events: CompetitionEngineEvent[] } | { ok: false; error: { code: string; message: string } },
    actionType: CompetitionActionType,
  ): Promise<CompetitionActionResult> {
    if (!result.ok) {
      return { ok: false, error: result.error };
    }
    set({ busy: true, error: null });
    try {
      const action = await commitAnyAction({
        previousState: previous,
        nextState: result.state,
        actionType,
      });
      rememberAppliedAction(result.state.gameId, action.id);
      publishStateChanged(result.state.gameId, action.id);
      const history = await listActionMeta(result.state.gameId);
      set({ game: result.state, actionHistory: history, busy: false });
      return { ok: true, state: result.state, events: result.events };
    } catch (error) {
      set({ busy: false, error: getErrorMessage(error) });
      return failure("PERSIST_FAILED", getErrorMessage(error));
    }
  }

  return {
    gameId: null,
    game: null,
    actionHistory: [],
    loading: false,
    hydrated: false,
    busy: false,
    error: null,
    role: "judge",

    async hydrateGame(gameId, options) {
      set({ loading: true, error: null, role: options?.role ?? "judge", gameId });
      try {
        const record = await loadGameRecord(gameId);
        if (!record || record.mode !== "competition") {
          throw new Error("Permainan kompetisi tidak ditemukan.");
        }
        if (!("mode" in record.state) || record.state.mode !== "competition") {
          throw new Error("State kompetisi tidak valid.");
        }
        const history = await listActionMeta(gameId);
        set({
          game: record.state,
          actionHistory: history,
          loading: false,
          hydrated: true,
        });
      } catch (error) {
        set({
          loading: false,
          hydrated: true,
          error: getErrorMessage(error),
          game: null,
        });
      }
    },

    async refreshGame(actionId) {
      const gameId = get().gameId;
      if (!gameId) return;
      if (actionId && !shouldApplySyncAction(gameId, actionId)) return;
      try {
        const record = await loadGameRecord(gameId);
        if (!record || record.mode !== "competition") return;
        if (!("mode" in record.state) || record.state.mode !== "competition") return;
        if (actionId) rememberAppliedAction(gameId, actionId);
        const history = await listActionMeta(gameId);
        set({ game: record.state, actionHistory: history, error: null });
      } catch (error) {
        set({ error: getErrorMessage(error) });
      }
    },

    resetGame() {
      set({
        gameId: null,
        game: null,
        actionHistory: [],
        loading: false,
        hydrated: false,
        busy: false,
        error: null,
      });
    },

    async submitMemberAnswer(text) {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(previous, engine.submitMemberAnswer(previous, text), "SUBMIT_MEMBER_ANSWER");
    },

    async editMemberAnswer(answerId, text) {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(previous, engine.editMemberAnswer(previous, answerId, text), "EDIT_MEMBER_ANSWER");
    },

    async startValidation() {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(previous, engine.startValidation(previous), "START_VALIDATION");
    },

    async acceptAnswer(memberAnswerId, matchedAnswerId) {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(
        previous,
        engine.acceptAnswer(previous, memberAnswerId, matchedAnswerId),
        "ACCEPT_ANSWER",
      );
    },

    async rejectAnswer(memberAnswerId) {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(previous, engine.rejectAnswer(previous, memberAnswerId), "REJECT_ANSWER");
    },

    async manualOverride(memberAnswerId, matchedAnswerId) {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(
        previous,
        engine.manualOverride(previous, memberAnswerId, matchedAnswerId),
        "MANUAL_OVERRIDE",
      );
    },

    async revealAnswers() {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(previous, engine.revealAnswers(previous), "REVEAL_ANSWERS");
    },

    async saveQuestionScore() {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(previous, engine.saveQuestionScore(previous), "SAVE_QUESTION_SCORE");
    },

    async advanceAfterScore() {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(previous, engine.advanceAfterScore(previous), "NEXT_QUESTION");
    },

    async startTieBreaker(input) {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(previous, engine.startTieBreaker(previous, input), "START_TIE_BREAKER");
    },

    async submitTieAnswer(text) {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(previous, engine.submitTieAnswer(previous, text), "SUBMIT_TIE_ANSWER");
    },

    async acceptTieAnswer(answerId, matchedAnswerId) {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(
        previous,
        engine.acceptTieAnswer(previous, answerId, matchedAnswerId),
        "ACCEPT_TIE_ANSWER",
      );
    },

    async rejectTieAnswer(answerId) {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(previous, engine.rejectTieAnswer(previous, answerId), "REJECT_TIE_ANSWER");
    },

    async overrideTieAnswer(answerId, matchedAnswerId) {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(
        previous,
        engine.overrideTieAnswer(previous, answerId, matchedAnswerId),
        "OVERRIDE_TIE_ANSWER",
      );
    },

    async revealTieAnswers() {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(previous, engine.revealTieAnswers(previous), "REVEAL_TIE_ANSWERS");
    },

    async completeTieBreaker() {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(previous, engine.completeTieBreaker(previous), "COMPLETE_TIE_BREAKER");
    },

    async selectQualifiedTeams(teamIds) {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(previous, engine.selectQualifiedTeams(previous, teamIds), "SELECT_QUALIFIED");
    },

    async createNextRound(input) {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(previous, engine.createNextRound(previous, input), "CREATE_NEXT_ROUND");
    },

    async finishGame() {
      const blocked = guard();
      if (blocked) return blocked;
      const previous = get().game!;
      return persist(previous, engine.finishGame(previous), "FINISH_GAME");
    },

    async pauseGame() {
      const game = get().game;
      if (!game) return failure("GAME_NOT_LOADED", "Permainan belum dimuat.");
      if (get().role === "display") {
        return failure("DISPLAY_READ_ONLY", "Public Display tidak dapat mengubah permainan.");
      }
      const result = engine.pauseGame(game);
      if (!result.ok) return { ok: false, error: result.error };
      set({ busy: true });
      try {
        await commitStateWithoutAction(result.state);
        publishStateChanged(result.state.gameId, `pause:${Date.now()}`);
        set({ game: result.state, busy: false });
        return { ok: true, state: result.state, events: result.events };
      } catch (error) {
        set({ busy: false, error: getErrorMessage(error) });
        return failure("PERSIST_FAILED", getErrorMessage(error));
      }
    },

    async resumeGame() {
      const game = get().game;
      if (!game) return failure("GAME_NOT_LOADED", "Permainan belum dimuat.");
      if (get().role === "display") {
        return failure("DISPLAY_READ_ONLY", "Public Display tidak dapat mengubah permainan.");
      }
      const result = engine.resumeGame(game);
      if (!result.ok) return { ok: false, error: result.error };
      set({ busy: true });
      try {
        await commitStateWithoutAction(result.state);
        publishStateChanged(result.state.gameId, `resume:${Date.now()}`);
        set({ game: result.state, busy: false });
        return { ok: true, state: result.state, events: result.events };
      } catch (error) {
        set({ busy: false, error: getErrorMessage(error) });
        return failure("PERSIST_FAILED", getErrorMessage(error));
      }
    },

    async undoLastAction() {
      const gameId = get().gameId;
      if (!gameId) return failure("GAME_NOT_LOADED", "Permainan belum dimuat.");
      if (get().role === "display") {
        return failure("DISPLAY_READ_ONLY", "Public Display tidak dapat mengubah permainan.");
      }
      set({ busy: true });
      try {
        const undone = await undoLatestAction(gameId);
        if (!undone) {
          set({ busy: false });
          return failure("NOTHING_TO_UNDO", "Tidak ada aksi untuk dibatalkan.");
        }
        if (!("mode" in undone.state) || undone.state.mode !== "competition") {
          set({ busy: false });
          return failure("INVALID_STATE", "State undo bukan kompetisi.");
        }
        publishStateChanged(gameId, `undo:${undone.removedAction.id}`);
        const history = await listActionMeta(gameId);
        set({ game: undone.state, actionHistory: history, busy: false });
        return { ok: true, state: undone.state, events: [] };
      } catch (error) {
        set({ busy: false, error: getErrorMessage(error) });
        return failure("UNDO_FAILED", getErrorMessage(error));
      }
    },

    clearError() {
      set({ error: null });
    },
  };
});
