export const GAME_STATUSES = [
  "SETUP",
  "READY",
  "FACE_OFF",
  "MAIN_PLAY",
  "STEAL",
  "ROUND_COMPLETED",
  "GAME_COMPLETED",
  "PAUSED",
] as const;

export type GameStatus = (typeof GAME_STATUSES)[number];

export const ACTIVE_GAME_STATUSES = [
  "SETUP",
  "READY",
  "FACE_OFF",
  "MAIN_PLAY",
  "STEAL",
  "ROUND_COMPLETED",
  "PAUSED",
] as const satisfies readonly GameStatus[];

export const TEAM_A_ID = "team-a";
export const TEAM_B_ID = "team-b";
export const DEFAULT_TEAM_IDS = [TEAM_A_ID, TEAM_B_ID] as const;

export type TeamId = string;

export interface Team {
  id: TeamId;
  name: string;
  score: number;
}

export interface GameQuestion {
  id: string;
  questionText: string;
  categoryId: string;
  categoryName: string;
  surveyCount: number;
}

export interface AnswerSnapshot {
  id: string;
  questionId: string;
  answerText: string;
  aliases: string[];
  points: number;
  displayOrder: number;
}

export interface RoundSnapshot {
  roundId: string;
  roundNumber: number;
  question: GameQuestion;
  answers: AnswerSnapshot[];
}

export const STEAL_STATUSES = ["none", "in_progress", "won", "lost"] as const;
export type StealStatus = (typeof STEAL_STATUSES)[number];

export type RoundCompletionReason =
  | "all_answers_revealed"
  | "steal_success"
  | "steal_failed"
  | "manual_faceoff_winner";

export const JUDGE_DECISION_KINDS = [
  "accept",
  "reject",
  "manual_override",
  "add_strike",
  "start_steal",
  "steal_success",
  "steal_failed",
  "switch_team",
  "start_main_play",
  "award_round",
] as const;

export type JudgeDecisionKind = (typeof JUDGE_DECISION_KINDS)[number];

export interface JudgeDecision {
  id: string;
  roundId: string;
  kind: JudgeDecisionKind;
  input: string;
  answerId: string | null;
  answerText: string | null;
  points: number;
  teamId: TeamId | null;
  createdAt: number;
}

export interface FaceOffAttempt {
  id: string;
  teamId: TeamId;
  input: string;
  answerId: string | null;
  answerText: string | null;
  points: number;
  correct: boolean;
  createdAt: number;
}

/**
 * Engine state. It is intentionally serialisable so the exact game can be
 * persisted to IndexedDB after every action and restored later.
 */
export interface GameState {
  gameId: string;
  gameStatus: GameStatus;
  pausedFromState: GameStatus | null;
  totalRounds: number;
  currentRound: number;
  currentRoundId: string;
  currentQuestion: GameQuestion;
  answers: AnswerSnapshot[];
  teams: Team[];
  activeTeamId: TeamId | null;
  mainTeamId: TeamId | null;
  faceOffTeamId: TeamId | null;
  faceOffAnswers: FaceOffAttempt[];
  roundPoints: number;
  strikes: number;
  revealedAnswerIds: string[];
  stealStatus: StealStatus;
  stealTeamId: TeamId | null;
  roundWinnerId: TeamId | null;
  roundAwarded: boolean;
  roundCompletionReason: RoundCompletionReason | null;
  pendingAnswerInput: string;
  /** Chronological judge decisions. Used only on the Judge Panel. */
  judgeDecisions: JudgeDecision[];
}

export type FaceOffLeader = {
  teamId: TeamId;
  bestPoints: number;
} | null;

export interface FaceOffProgress {
  attemptsA: number;
  attemptsB: number;
  bothAttempted: boolean;
  scoreA: number;
  scoreB: number;
  leaderTeamId: TeamId | null;
  isTie: boolean;
  allAnswersRevealed: boolean;
  /** True when no more face-off answers can be entered (leader found or board exhausted). */
  answeringLocked: boolean;
  /** Enough information exists to hand control to a team. */
  readyForMainPlay: boolean;
  /** The host must pick the main team manually because the face-off is tied. */
  requiresManualChoice: boolean;
}

export type ClassicGameActionType =
  | "START_MAIN_PLAY"
  | "CONFIRM_ANSWER"
  | "MANUAL_OVERRIDE"
  | "MARK_WRONG"
  | "ADD_STRIKE"
  | "START_STEAL"
  | "SWITCH_TEAM"
  | "AWARD_ROUND_POINTS"
  | "NEXT_ROUND";

/** @deprecated Prefer ClassicGameActionType; kept for existing imports. */
export type GameActionType =
  | ClassicGameActionType
  | import("./competition").CompetitionActionType;

export const GAME_ACTION_LABELS: Record<ClassicGameActionType, string> = {
  START_MAIN_PLAY: "Main Play dimulai",
  CONFIRM_ANSWER: "Jawaban dikonfirmasi",
  MANUAL_OVERRIDE: "Override manual juri",
  MARK_WRONG: "Jawaban ditandai salah",
  ADD_STRIKE: "Strike ditambahkan",
  START_STEAL: "Steal dimulai",
  SWITCH_TEAM: "Giliran tim dialihkan",
  AWARD_ROUND_POINTS: "Poin ronde dibagikan",
  NEXT_ROUND: "Ronde berikutnya",
};

export type EngineEvent =
  | { type: "GAME_STARTED" }
  | { type: "FACE_OFF_STARTED" }
  | { type: "MAIN_PLAY_STARTED"; teamId: TeamId }
  | { type: "ANSWER_REVEALED"; answerId: string; points: number }
  | { type: "FACE_OFF_ATTEMPT_RECORDED"; teamId: TeamId; correct: boolean }
  | { type: "MAIN_PLAY_TURN_CHANGED"; teamId: TeamId }
  | { type: "STRIKE_ADDED"; strikes: number }
  | { type: "STEAL_STARTED"; teamId: TeamId }
  | { type: "STEAL_SUCCEEDED"; teamId: TeamId }
  | { type: "STEAL_FAILED"; teamId: TeamId }
  | {
      type: "ROUND_COMPLETED";
      winnerTeamId: TeamId;
      reason: RoundCompletionReason;
    }
  | { type: "ROUND_POINTS_AWARDED"; teamId: TeamId; points: number }
  | { type: "ROUND_STARTED"; roundNumber: number }
  | { type: "GAME_COMPLETED" }
  | { type: "TEAM_SWITCHED"; teamId: TeamId }
  | { type: "GAME_PAUSED" }
  | { type: "GAME_RESUMED" };

export type EngineErrorCode =
  | "INVALID_STATE"
  | "INVALID_TRANSITION"
  | "INVALID_INPUT"
  | "INVALID_TEAM"
  | "INVALID_QUESTION"
  | "INVALID_ANSWER"
  | "ANSWER_NOT_FOUND"
  | "ANSWER_NOT_MATCHED"
  | "ANSWER_ALREADY_REVEALED"
  | "AMBIGUOUS_ANSWER"
  | "ANSWER_ALREADY_FOUND"
  | "STRIKE_LIMIT_REACHED"
  | "STEAL_NOT_AVAILABLE"
  | "STEAL_ALREADY_RESOLVED"
  | "FACE_OFF_NOT_READY"
  | "FACE_OFF_LOCKED"
  | "TIE_REQUIRES_MANUAL_TEAM"
  | "MANUAL_OVERRIDE_NOT_ALLOWED"
  | "ROUND_NOT_FOUND"
  | "ROUND_NOT_COMPLETE"
  | "ROUND_ALREADY_AWARDED"
  | "ROUND_NOT_AWARDED"
  | "ROUND_NOT_FINAL"
  | "GAME_NOT_ACTIVE"
  | "GAME_ALREADY_COMPLETED"
  | "UNKNOWN_ACTION";

export interface EngineError {
  code: EngineErrorCode;
  message: string;
}

export type EngineResult<T> =
  | { ok: true; state: T; events: EngineEvent[] }
  | { ok: false; error: EngineError; events?: never };

export interface CreateGameParams {
  gameId: string;
  teamAName: string;
  teamBName: string;
  totalRounds: number;
  firstRound: RoundSnapshot;
}

export interface GameSetupValues {
  teamAName: string;
  teamBName: string;
  totalRounds: number;
  questionIds: string[];
}

export interface GameRecord {
  id: string;
  /** Discriminator for classic Face Off vs multi-team competition. */
  mode: import("./competition").GameMode;
  /** Display name for competition events; classic may use empty string. */
  name: string;
  status: GameStatus | import("./competition").CompetitionStatus;
  pausedFromState: GameStatus | import("./competition").CompetitionStatus | null;
  teamAName: string;
  teamBName: string;
  teamAScore: number;
  teamBScore: number;
  totalRounds: number;
  currentRound: number;
  currentRoundId: string | null;
  createdAt: number;
  updatedAt: number;
  finishedAt: number | null;
  /** Complete engine snapshot used for lossless resume. */
  state: GameState | import("./competition").CompetitionGameState;
}

export type GameRoundStatus = "pending" | "in_progress" | "completed";

export interface GameRoundRecord {
  id: string;
  gameId: string;
  roundNumber: number;
  questionSnapshot: GameQuestion;
  answerSnapshots: AnswerSnapshot[];
  activeTeamId: TeamId | null;
  mainTeamId: TeamId | null;
  faceOffTeamId: TeamId | null;
  faceOffAnswers: FaceOffAttempt[];
  roundPoints: number;
  strikes: number;
  revealedAnswerIds: string[];
  stealStatus: StealStatus;
  stealTeamId: TeamId | null;
  winnerTeamId: TeamId | null;
  roundAwarded: boolean;
  completionReason: RoundCompletionReason | null;
  status: GameRoundStatus;
}

export interface GameActionRecord {
  id: string;
  gameId: string;
  roundId: string;
  actionType: GameActionType;
  previousState: GameState | import("./competition").CompetitionGameState;
  nextState: GameState | import("./competition").CompetitionGameState;
  createdAt: number;
}

export interface GameActionMeta {
  id: string;
  actionType: GameActionType;
  createdAt: number;
}

export interface GameWithRounds {
  game: GameRecord;
  rounds: GameRoundRecord[];
}

export interface GameSetupAvailable {
  questionIds: string[];
  totalRounds: number;
}
