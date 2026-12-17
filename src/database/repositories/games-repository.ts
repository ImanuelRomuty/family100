import { db as defaultDb } from "@/database/db";
import type { Family100Database } from "@/database/schema";
import { undoLastAction as undoEngineAction } from "@/engine/game-engine";
import { roundStatusFromState } from "@/engine/game-rules";
import { AppError } from "@/lib/errors";
import { createId } from "@/lib/id";
import {
  TEAM_A_ID,
  TEAM_B_ID,
  type AnswerSnapshot,
  type GameActionMeta,
  type GameActionRecord,
  type GameActionType,
  type GameRecord,
  type GameRoundRecord,
  type GameState,
  type GameWithRounds,
  type RoundSnapshot,
} from "@/types";
import { parseGameState } from "@/validations/game";

function cloneAnswers(answers: AnswerSnapshot[]): AnswerSnapshot[] {
  return answers.map((answer) => ({ ...answer, aliases: [...answer.aliases] }));
}

function teamSummary(state: GameState): {
  teamAName: string;
  teamBName: string;
  teamAScore: number;
  teamBScore: number;
} {
  const teamA = state.teams.find((team) => team.id === TEAM_A_ID);
  const teamB = state.teams.find((team) => team.id === TEAM_B_ID);
  if (!teamA || !teamB) {
    throw new AppError("Data tim pada permainan tidak lengkap.", "INVALID_GAME_STATE");
  }
  return {
    teamAName: teamA.name,
    teamBName: teamB.name,
    teamAScore: teamA.score,
    teamBScore: teamB.score,
  };
}

function buildGameRecord(
  state: GameState,
  existing: GameRecord | undefined,
  now: number,
): GameRecord {
  const teams = teamSummary(state);
  const finishedAt =
    state.gameStatus === "GAME_COMPLETED"
      ? existing?.finishedAt ?? now
      : null;

  return {
    id: state.gameId,
    status: state.gameStatus,
    pausedFromState: state.pausedFromState,
    ...teams,
    totalRounds: state.totalRounds,
    currentRound: state.currentRound,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    finishedAt,
    state,
  };
}

function emptyRoundDynamics(): Pick<
  GameRoundRecord,
  | "activeTeamId"
  | "mainTeamId"
  | "faceOffTeamId"
  | "faceOffAnswers"
  | "roundPoints"
  | "strikes"
  | "revealedAnswerIds"
  | "stealStatus"
  | "stealTeamId"
  | "winnerTeamId"
  | "roundAwarded"
  | "completionReason"
> {
  return {
    activeTeamId: null,
    mainTeamId: null,
    faceOffTeamId: null,
    faceOffAnswers: [],
    roundPoints: 0,
    strikes: 0,
    revealedAnswerIds: [],
    stealStatus: "none",
    stealTeamId: null,
    winnerTeamId: null,
    roundAwarded: false,
    completionReason: null,
  };
}

export function buildRoundRecords(
  gameId: string,
  snapshots: RoundSnapshot[],
): GameRoundRecord[] {
  return snapshots.map((snapshot) => ({
    id: snapshot.roundId,
    gameId,
    roundNumber: snapshot.roundNumber,
    questionSnapshot: { ...snapshot.question },
    answerSnapshots: cloneAnswers(snapshot.answers),
    ...emptyRoundDynamics(),
    status: "pending",
  }));
}

function dynamicFieldsFromState(state: GameState): Pick<
  GameRoundRecord,
  | "activeTeamId"
  | "mainTeamId"
  | "faceOffTeamId"
  | "faceOffAnswers"
  | "roundPoints"
  | "strikes"
  | "revealedAnswerIds"
  | "stealStatus"
  | "stealTeamId"
  | "winnerTeamId"
  | "roundAwarded"
  | "completionReason"
> {
  return {
    activeTeamId: state.activeTeamId,
    mainTeamId: state.mainTeamId,
    faceOffTeamId: state.faceOffTeamId,
    faceOffAnswers: state.faceOffAnswers.map((attempt) => ({ ...attempt })),
    roundPoints: state.roundPoints,
    strikes: state.strikes,
    revealedAnswerIds: [...state.revealedAnswerIds],
    stealStatus: state.stealStatus,
    stealTeamId: state.stealTeamId,
    winnerTeamId: state.roundWinnerId,
    roundAwarded: state.roundAwarded,
    completionReason: state.roundCompletionReason,
  };
}

async function syncGameRounds(
  state: GameState,
  database: Family100Database,
): Promise<void> {
  const rounds = await database.gameRounds
    .where("gameId")
    .equals(state.gameId)
    .sortBy("roundNumber");

  if (rounds.length === 0) return;

  const currentStatus = roundStatusFromState(state);

  for (const round of rounds) {
    let updated: GameRoundRecord;

    if (round.roundNumber < state.currentRound) {
      if (round.status === "completed") continue;
      updated = { ...round, status: "completed" };
    } else if (round.roundNumber > state.currentRound) {
      const dynamics = emptyRoundDynamics();
      const alreadyReset =
        round.status === "pending" &&
        round.activeTeamId === null &&
        round.mainTeamId === null &&
        round.faceOffTeamId === null &&
        round.faceOffAnswers.length === 0 &&
        round.revealedAnswerIds.length === 0 &&
        round.roundPoints === 0 &&
        round.strikes === 0 &&
        round.stealStatus === "none" &&
        round.stealTeamId === null &&
        round.winnerTeamId === null &&
        round.roundAwarded === false &&
        round.completionReason === null;
      if (alreadyReset) continue;
      updated = { ...round, ...dynamics, status: "pending" };
    } else {
      updated = {
        ...round,
        ...dynamicFieldsFromState(state),
        status: currentStatus,
      };
    }

    await database.gameRounds.put(updated);
  }
}

export async function saveNewGame(
  state: GameState,
  snapshots: RoundSnapshot[],
  database: Family100Database = defaultDb,
): Promise<GameRecord> {
  const parsed = parseGameState(state);
  if (!parsed) {
    throw new AppError("State permainan baru tidak valid.", "INVALID_GAME_STATE");
  }

  const now = Date.now();
  const record = buildGameRecord(parsed, undefined, now);
  const rounds = buildRoundRecords(parsed.gameId, snapshots);

  await database.transaction(
    "rw",
    database.games,
    database.gameRounds,
    async () => {
      await database.games.add(record);
      await database.gameRounds.bulkAdd(rounds);
      await syncGameRounds(parsed, database);
    },
  );

  return record;
}

export interface CommitActionInput {
  previousState: GameState;
  nextState: GameState;
  actionType: GameActionType;
  database?: Family100Database;
}

export async function commitAction(input: CommitActionInput): Promise<GameActionRecord> {
  const database = input.database ?? defaultDb;
  const nextState = parseGameState(input.nextState);
  if (!nextState) {
    throw new AppError("Aksi menghasilkan state yang tidak valid.", "INVALID_GAME_STATE");
  }
  if (nextState.gameId !== input.previousState.gameId) {
    throw new AppError("State sebelum dan sesudah aksi tidak cocok.", "INVALID_GAME_STATE");
  }

  return database.transaction(
    "rw",
    database.games,
    database.gameRounds,
    database.gameActions,
    async () => {
      const existing = await database.games.get(nextState.gameId);
      if (!existing) {
        throw new AppError("Permainan tidak ditemukan.", "GAME_NOT_FOUND");
      }

      const latest = await getLatestActionRow(nextState.gameId, database);
      const now = Math.max(Date.now(), (latest?.createdAt ?? 0) + 1);
      const record = buildGameRecord(nextState, existing, now);
      const action: GameActionRecord = {
        id: createId("act"),
        gameId: nextState.gameId,
        roundId:
          input.actionType === "NEXT_ROUND"
            ? input.previousState.currentRoundId
            : nextState.currentRoundId,
        actionType: input.actionType,
        previousState: input.previousState,
        nextState,
        createdAt: now,
      };

      await database.games.put(record);
      await database.gameActions.add(action);
      await syncGameRounds(nextState, database);
      return action;
    },
  );
}

/**
 * Persists transitions that are not undoable gameplay actions (starting the
 * face off, pause and resume).
 */
export async function commitStateWithoutAction(
  state: GameState,
  database: Family100Database = defaultDb,
): Promise<GameRecord> {
  const parsed = parseGameState(state);
  if (!parsed) {
    throw new AppError("State permainan tidak valid.", "INVALID_GAME_STATE");
  }

  return database.transaction(
    "rw",
    database.games,
    database.gameRounds,
    async () => {
      const existing = await database.games.get(parsed.gameId);
      if (!existing) {
        throw new AppError("Permainan tidak ditemukan.", "GAME_NOT_FOUND");
      }
      const record = buildGameRecord(parsed, existing, Date.now());
      await database.games.put(record);
      await syncGameRounds(parsed, database);
      return record;
    },
  );
}

function sortActionsDescending(actions: GameActionRecord[]): GameActionRecord[] {
  return [...actions].sort(
    (a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id),
  );
}

async function getLatestActionRow(
  gameId: string,
  database: Family100Database,
): Promise<GameActionRecord | undefined> {
  const actions = await database.gameActions.where("gameId").equals(gameId).toArray();
  return sortActionsDescending(actions)[0];
}

export async function listActionMeta(
  gameId: string,
  database: Family100Database = defaultDb,
): Promise<GameActionMeta[]> {
  const actions = await database.gameActions.where("gameId").equals(gameId).toArray();
  return [...actions]
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
    .map((action) => ({
      id: action.id,
      actionType: action.actionType,
      createdAt: action.createdAt,
    }));
}

export interface UndoResult {
  removedAction: GameActionRecord;
  state: GameState;
}

export async function undoLatestAction(
  gameId: string,
  database: Family100Database = defaultDb,
): Promise<UndoResult | null> {
  return database.transaction(
    "rw",
    database.games,
    database.gameRounds,
    database.gameActions,
    async () => {
      const existing = await database.games.get(gameId);
      if (!existing) {
        throw new AppError("Permainan tidak ditemukan.", "GAME_NOT_FOUND");
      }

      const latest = await getLatestActionRow(gameId, database);
      if (!latest) return null;

      const undone = undoEngineAction(existing.state, latest.previousState);
      if (!undone.ok) {
        throw new AppError(undone.error.message, undone.error.code);
      }

      const record = buildGameRecord(undone.state, existing, Date.now());
      await database.gameActions.delete(latest.id);
      await database.games.put(record);
      await syncGameRounds(undone.state, database);
      return { removedAction: latest, state: undone.state };
    },
  );
}

async function findRecoverableState(
  gameId: string,
  database: Family100Database,
): Promise<GameState | null> {
  const actions = await database.gameActions.where("gameId").equals(gameId).toArray();
  for (const action of sortActionsDescending(actions)) {
    const parsed = parseGameState(action.nextState);
    if (parsed && parsed.gameId === gameId) return parsed;
  }
  return null;
}

export async function loadGameRecord(
  gameId: string,
  database: Family100Database = defaultDb,
): Promise<GameRecord | undefined> {
  const game = await database.games.get(gameId);
  if (!game) return undefined;

  let state = parseGameState(game.state);
  let recovered = false;
  if (!state || state.gameId !== game.id) {
    state = await findRecoverableState(gameId, database);
    recovered = Boolean(state);
  }
  if (!state) {
    throw new AppError(
      "Data permainan ini rusak dan tidak dapat dilanjutkan. Coba buat permainan baru.",
      "GAME_CORRUPT",
    );
  }

  // Derive summary fields from the canonical state so a stale summary never
  // makes scores or statuses appear wrong in the UI.
  const derived = buildGameRecord(state, game, game.updatedAt);
  return recovered ? { ...derived, updatedAt: Date.now() } : { ...game, ...derived };
}

export async function getGameRoundRecords(
  gameId: string,
  database: Family100Database = defaultDb,
): Promise<GameRoundRecord[]> {
  return database.gameRounds.where("gameId").equals(gameId).sortBy("roundNumber");
}

export async function loadGameWithRounds(
  gameId: string,
  database: Family100Database = defaultDb,
): Promise<GameWithRounds | undefined> {
  const game = await loadGameRecord(gameId, database);
  if (!game) return undefined;
  const rounds = await getGameRoundRecords(gameId, database);
  return { game, rounds };
}

export async function listGames(
  database: Family100Database = defaultDb,
): Promise<GameRecord[]> {
  const games = await database.games.toArray();
  const valid: GameRecord[] = [];
  for (const game of games) {
    const state = parseGameState(game.state);
    if (!state || state.gameId !== game.id) {
      console.warn(`[Family100] Melewati permainan dengan state rusak: ${game.id}`);
      continue;
    }
    const derived = buildGameRecord(state, game, game.updatedAt);
    valid.push({ ...game, ...derived });
  }
  return valid;
}

export async function getNextRoundSnapshot(
  gameId: string,
  roundNumber: number,
  database: Family100Database = defaultDb,
): Promise<RoundSnapshot | undefined> {
  const rounds = await database.gameRounds.where("gameId").equals(gameId).toArray();
  const round = rounds.find((item) => item.roundNumber === roundNumber);
  if (!round) return undefined;

  return {
    roundId: round.id,
    roundNumber: round.roundNumber,
    question: { ...round.questionSnapshot },
    answers: cloneAnswers(round.answerSnapshots),
  };
}

/**
 * Run when the app opens. Active games are validated against the state schema;
 * a corrupt snapshot can be recovered from the most recent undo record. Summary
 * columns are made consistent with the canonical engine state.
 */
export async function reconcileStoredGames(
  database: Family100Database = defaultDb,
): Promise<{ repaired: number; corrupt: string[] }> {
  const games = await database.games.toArray();
  let repaired = 0;
  const corrupt: string[] = [];

  for (const game of games) {
    let state = parseGameState(game.state);
    let recovered = false;
    if (!state || state.gameId !== game.id) {
      state = await findRecoverableState(game.id, database);
      recovered = Boolean(state);
    }
    if (!state) {
      corrupt.push(game.id);
      console.warn(`[Family100] Data permainan rusak tidak dapat dipulihkan: ${game.id}`);
      continue;
    }

    const record = buildGameRecord(state, game, game.updatedAt);
    const changed =
      recovered ||
      game.status !== record.status ||
      game.pausedFromState !== record.pausedFromState ||
      game.teamAName !== record.teamAName ||
      game.teamBName !== record.teamBName ||
      game.teamAScore !== record.teamAScore ||
      game.teamBScore !== record.teamBScore ||
      game.totalRounds !== record.totalRounds ||
      game.currentRound !== record.currentRound ||
      (state.gameStatus !== "GAME_COMPLETED" && game.finishedAt !== null) ||
      (state.gameStatus === "GAME_COMPLETED" && game.finishedAt === null);

    if (!changed) continue;

    await database.transaction(
      "rw",
      database.games,
      database.gameRounds,
      async () => {
        await database.games.put({
          ...record,
          createdAt: game.createdAt,
          updatedAt: game.updatedAt,
        });
        await syncGameRounds(state, database);
      },
    );
    repaired += 1;
  }

  return { repaired, corrupt };
}
