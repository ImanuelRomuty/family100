"use client";

import { create } from "zustand";

import * as engine from "@/engine/game-engine";
import {
  commitAction,
  commitStateWithoutAction,
  getNextRoundSnapshot,
  listActionMeta,
  loadGameRecord,
  undoLatestAction,
} from "@/database/repositories/games-repository";
import { AppError, getErrorMessage } from "@/lib/errors";
import {
  publishStateChanged,
  rememberAppliedAction,
  shouldApplySyncAction,
} from "@/lib/game-sync";
import { createId } from "@/lib/id";
import type {
  EngineEvent,
  GameActionMeta,
  GameActionType,
  GameState,
  TeamId,
} from "@/types";

export interface GameActionFailure {
  code: string;
  message: string;
}

export type GameActionResult =
  | { ok: true; state: GameState; events: EngineEvent[] }
  | { ok: false; error: GameActionFailure };

interface GameStore {
  gameId: string | null;
  game: GameState | null;
  actionHistory: GameActionMeta[];
  loading: boolean;
  hydrated: boolean;
  busy: boolean;
  error: string | null;

  role: "judge" | "display";

  hydrateGame: (gameId: string, options?: { role?: "judge" | "display" }) => Promise<void>;
  refreshGame: (actionId?: string) => Promise<void>;
  resetGame: () => void;

  submitAnswer: (rawInput: string) => GameActionResult;
  confirmAnswer: (answerId?: string) => Promise<GameActionResult>;
  manualOverride: (answerId: string) => Promise<GameActionResult>;
  markWrongAnswer: () => Promise<GameActionResult>;
  addStrike: () => Promise<GameActionResult>;
  startSteal: () => Promise<GameActionResult>;
  startMainPlay: (manualTeamId?: TeamId) => Promise<GameActionResult>;
  switchTeam: () => Promise<GameActionResult>;
  awardRoundPoints: () => Promise<GameActionResult>;
  nextRound: () => Promise<GameActionResult>;
  pauseGame: () => Promise<GameActionResult>;
  resumeGame: () => Promise<GameActionResult>;
  undoLastAction: () => Promise<GameActionResult>;
  clearError: () => void;
}

function failure(code: string, message: string): GameActionResult {
  return { ok: false, error: { code, message } };
}

function engineFailure(error: { code: string; message: string }): GameActionResult {
  return { ok: false, error: { code: error.code, message: error.message } };
}

function toMeta(actionType: GameActionType, record: { id: string; createdAt: number }): GameActionMeta {
  return { id: record.id, actionType, createdAt: record.createdAt };
}

export const useGameStore = create<GameStore>()((set, get) => {
  function guardGameplay(actionName: string): GameActionResult | null {
    const game = get().game;
    if (!game) {
      return failure("GAME_NOT_LOADED", "Permainan belum dimuat.");
    }
    if (get().loading) {
      return failure("GAME_LOADING", "Permainan masih dimuat.");
    }
    if (get().busy) {
      return failure("SYSTEM_BUSY", "Masih memproses aksi sebelumnya. Tunggu sebentar.");
    }
    if (game.gameStatus === "PAUSED") {
      return failure("GAME_PAUSED", "Permainan sedang dijeda. Lanjutkan permainan terlebih dahulu.");
    }
    if (game.gameStatus === "GAME_COMPLETED") {
      return failure("GAME_COMPLETED", "Permainan sudah selesai.");
    }
    if (get().role === "display") {
      return failure("DISPLAY_READ_ONLY", "Public Display tidak dapat mengubah permainan.");
    }

    void actionName;
    return null;
  }

  async function commitWithAction(
    actionType: GameActionType,
    current: GameState,
    result: { state: GameState; events: EngineEvent[] },
  ): Promise<GameActionResult> {
    try {
      const action = await commitAction({
        previousState: current,
        nextState: result.state,
        actionType,
      });

      if (get().gameId === current.gameId) {
        set((state) => ({
          game: result.state,
          busy: false,
          error: null,
          actionHistory: [...state.actionHistory, toMeta(actionType, action)],
        }));
      }

      publishStateChanged(current.gameId, action.id);
      return { ok: true, state: result.state, events: result.events };
    } catch (error) {
      const message = getErrorMessage(error);
      if (get().gameId === current.gameId) {
        set({ busy: false, error: message });
      }
      return failure("PERSISTENCE_ERROR", message);
    }
  }

  async function runPersistedEngineAction(
    actionType: GameActionType,
    run: (current: GameState) => EngineResult,
  ): Promise<GameActionResult> {
    const guarded = guardGameplay(actionType);
    if (guarded) return guarded;

    const current = get().game!;
    const result = run(current);
    if (!result.ok) {
      set({ error: result.error.message });
      return engineFailure(result.error);
    }

    set({ busy: true, error: null });
    return commitWithAction(actionType, current, result);
  }

  async function runStateOnly(
    run: (current: GameState) => EngineResult,
    allowPaused: boolean,
  ): Promise<GameActionResult> {
    const current = get().game;
    if (!current) return failure("GAME_NOT_LOADED", "Permainan belum dimuat.");
    if (get().role === "display") {
      return failure("DISPLAY_READ_ONLY", "Public Display tidak dapat mengubah permainan.");
    }
    if (get().busy) return failure("SYSTEM_BUSY", "Masih memproses aksi sebelumnya.");
    if (!allowPaused && current.gameStatus === "PAUSED") {
      return failure("GAME_PAUSED", "Permainan sedang dijeda.");
    }

    const result = run(current);
    if (!result.ok) {
      set({ error: result.error.message });
      return engineFailure(result.error);
    }

    set({ busy: true, error: null });
    try {
      await commitStateWithoutAction(result.state);
      if (get().gameId === current.gameId) {
        set({ game: result.state, busy: false, error: null });
      }
      publishStateChanged(current.gameId, createId("sync"));
      return { ok: true, state: result.state, events: result.events };
    } catch (error) {
      const message = getErrorMessage(error);
      if (get().gameId === current.gameId) {
        set({ busy: false, error: message });
      }
      return failure("PERSISTENCE_ERROR", message);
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

    hydrateGame: async (gameId: string, options) => {
      const current = get();
      if (!gameId) return;
      const role = options?.role ?? "judge";
      if (current.gameId === gameId && current.role === role && (current.loading || current.hydrated)) {
        return;
      }

      set({
        gameId,
        role,
        loading: true,
        hydrated: false,
        busy: false,
        error: null,
        game: current.game?.gameId === gameId ? current.game : null,
        actionHistory: current.game?.gameId === gameId ? current.actionHistory : [],
      });

      try {
        const record = await loadGameRecord(gameId);
        if (!record) {
          if (get().gameId === gameId) {
            set({
              loading: false,
              hydrated: false,
              error: "Permainan tidak ditemukan di browser ini.",
            });
          }
          return;
        }

        if (record.mode === "competition" || ("mode" in record.state && record.state.mode === "competition")) {
          throw new AppError(
            "Permainan kompetisi harus dibuka lewat panel kompetisi.",
            "INVALID_GAME_STATE",
          );
        }

        let state = record.state as GameState;
        if (role === "judge" && (state.gameStatus === "SETUP" || state.gameStatus === "READY")) {
          if (state.gameStatus === "SETUP") {
            const ready = engine.startGame(state);
            if (!ready.ok) throw new AppError(ready.error.message, ready.error.code);
            state = ready.state;
          }
          const faceOff = engine.startFaceOff(state);
          if (!faceOff.ok) throw new AppError(faceOff.error.message, faceOff.error.code);
          await commitStateWithoutAction(faceOff.state);
          state = faceOff.state;
          publishStateChanged(gameId, createId("sync"));
        }

        const history = await listActionMeta(gameId);
        if (get().gameId !== gameId) return;
        for (const action of history) rememberAppliedAction(gameId, action.id);

        set({
          game: state,
          actionHistory: history,
          loading: false,
          hydrated: true,
          busy: false,
          error: null,
          role,
        });
      } catch (error) {
        if (get().gameId === gameId) {
          set({
            game: null,
            loading: false,
            hydrated: false,
            busy: false,
            error: getErrorMessage(error),
          });
        }
      }
    },

    refreshGame: async (actionId) => {
      const current = get();
      const gameId = current.gameId;
      if (!gameId || current.loading) return;
      if (actionId && !shouldApplySyncAction(gameId, actionId)) return;

      try {
        const record = await loadGameRecord(gameId);
        if (!record || get().gameId !== gameId) return;
        if (record.mode === "competition" || ("mode" in record.state && record.state.mode === "competition")) {
          return;
        }
        const history = await listActionMeta(gameId);
        if (get().gameId !== gameId) return;
        for (const action of history) rememberAppliedAction(gameId, action.id);
        set({
          game: record.state as GameState,
          actionHistory: history,
          error: null,
        });
      } catch (error) {
        if (get().gameId === gameId) {
          set({ error: getErrorMessage(error) });
        }
      }
    },

    resetGame: () =>
      set({
        gameId: null,
        game: null,
        actionHistory: [],
        loading: false,
        hydrated: false,
        busy: false,
        error: null,
        role: "judge",
      }),

    submitAnswer: (rawInput: string) => {
      const guarded = guardGameplay("SUBMIT_ANSWER");
      if (guarded) return guarded;
      const current = get().game!;
      const result = engine.submitAnswer(current, rawInput);
      if (!result.ok) {
        set({ error: result.error.message });
        return engineFailure(result.error);
      }
      set({ game: result.state, error: null });
      return { ok: true, state: result.state, events: result.events };
    },

    confirmAnswer: (answerId?: string) =>
      runPersistedEngineAction("CONFIRM_ANSWER", (state) =>
        engine.confirmAnswer(state, answerId),
      ),

    manualOverride: (answerId: string) =>
      runPersistedEngineAction("MANUAL_OVERRIDE", (state) =>
        engine.manualOverride(state, answerId),
      ),

    markWrongAnswer: () =>
      runPersistedEngineAction("MARK_WRONG", (state) => engine.markWrongAnswer(state)),

    addStrike: () =>
      runPersistedEngineAction("ADD_STRIKE", (state) => engine.addStrike(state)),

    startSteal: () =>
      runPersistedEngineAction("START_STEAL", (state) => engine.startSteal(state)),

    startMainPlay: (manualTeamId?: TeamId) =>
      runPersistedEngineAction("START_MAIN_PLAY", (state) =>
        engine.startMainPlay(state, manualTeamId),
      ),

    switchTeam: () =>
      runPersistedEngineAction("SWITCH_TEAM", (state) => engine.switchTeam(state)),

    awardRoundPoints: () =>
      runPersistedEngineAction("AWARD_ROUND_POINTS", (state) =>
        engine.awardRoundPoints(state),
      ),

    nextRound: async () => {
      const guarded = guardGameplay("NEXT_ROUND");
      if (guarded) return guarded;

      const current = get().game!;
      if (get().role === "display") {
        return failure("DISPLAY_READ_ONLY", "Public Display tidak dapat mengubah permainan.");
      }
      if (current.gameStatus !== "ROUND_COMPLETED") {
        const message = "Ronde berikutnya hanya dapat dimulai setelah ronde selesai.";
        set({ error: message });
        return failure("INVALID_STATE", message);
      }
      if (!current.roundAwarded) {
        const message = "Konfirmasi dan bagikan poin ronde sebelum melanjutkan.";
        set({ error: message });
        return failure("ROUND_NOT_AWARDED", message);
      }

      set({ busy: true, error: null });

      try {
        let nextSnapshot = undefined;
        if (current.currentRound < current.totalRounds) {
          nextSnapshot = await getNextRoundSnapshot(
            current.gameId,
            current.currentRound + 1,
          );
          if (!nextSnapshot) {
            const message = "Data pertanyaan untuk ronde berikutnya tidak ditemukan.";
            if (get().gameId === current.gameId) {
              set({ busy: false, error: message });
            }
            return failure("ROUND_NOT_FOUND", message);
          }
        }

        const result = engine.nextRound(current, nextSnapshot);
        if (!result.ok) {
          if (get().gameId === current.gameId) {
            set({ busy: false, error: result.error.message });
          }
          return engineFailure(result.error);
        }
        return commitWithAction("NEXT_ROUND", current, result);
      } catch (error) {
        const message = getErrorMessage(error);
        if (get().gameId === current.gameId) {
          set({ busy: false, error: message });
        }
        return failure("PERSISTENCE_ERROR", message);
      }
    },

    pauseGame: () => runStateOnly((state) => engine.pauseGame(state), false),

    resumeGame: () => runStateOnly((state) => engine.resumeGame(state), true),

    undoLastAction: async () => {
      const guarded = guardGameplay("UNDO");
      if (guarded) return guarded;
      if (get().role === "display") {
        return failure("DISPLAY_READ_ONLY", "Public Display tidak dapat mengubah permainan.");
      }

      const current = get().game!;
      set({ busy: true, error: null });
      try {
        const undone = await undoLatestAction(current.gameId);
        if (!undone) {
          const message = "Tidak ada aksi yang dapat di-undo.";
          if (get().gameId === current.gameId) {
            set({ busy: false, error: message });
          }
          return failure("NO_ACTION", message);
        }

        if ("mode" in undone.state && undone.state.mode === "competition") {
          const message = "Undo kompetisi tidak valid di mode klasik.";
          if (get().gameId === current.gameId) {
            set({ busy: false, error: message });
          }
          return failure("INVALID_STATE", message);
        }

        const classicState = undone.state as GameState;
        if (get().gameId === current.gameId) {
          set((state) => ({
            game: classicState,
            busy: false,
            error: null,
            actionHistory: state.actionHistory.filter(
              (action) => action.id !== undone.removedAction.id,
            ),
          }));
        }
        publishStateChanged(current.gameId, `undo:${undone.removedAction.id}`);
        return { ok: true, state: classicState, events: [] };
      } catch (error) {
        const message = getErrorMessage(error);
        if (get().gameId === current.gameId) {
          set({ busy: false, error: message });
        }
        return failure("UNDO_FAILED", message);
      }
    },

    clearError: () => set({ error: null }),
  };
});

type EngineResult = ReturnType<typeof engine.confirmAnswer>;
