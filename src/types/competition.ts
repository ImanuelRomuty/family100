import type { AnswerSnapshot, GameQuestion, TeamId } from "./game";

export const GAME_MODES = ["classic", "competition"] as const;
export type GameMode = (typeof GAME_MODES)[number];

export const COMPETITION_STATUSES = [
  "SETUP",
  "READY",
  "COLLECTING_ANSWERS",
  "VALIDATING",
  "REVEAL",
  "QUESTION_SCORED",
  "ROUND_COMPLETE",
  "TIE_BREAKER",
  "ADVANCEMENT",
  "GAME_COMPLETED",
  "PAUSED",
] as const;

export type CompetitionStatus = (typeof COMPETITION_STATUSES)[number];

export const COMPETITION_ACTIVE_STATUSES = [
  "SETUP",
  "READY",
  "COLLECTING_ANSWERS",
  "VALIDATING",
  "REVEAL",
  "QUESTION_SCORED",
  "ROUND_COMPLETE",
  "TIE_BREAKER",
  "ADVANCEMENT",
  "PAUSED",
] as const satisfies readonly CompetitionStatus[];

export const TEAM_QUESTION_STATUSES = [
  "pending",
  "collecting",
  "validating",
  "revealed",
  "scored",
] as const;

export type TeamQuestionStatus = (typeof TEAM_QUESTION_STATUSES)[number];

export const VALIDATION_STATUSES = [
  "PENDING",
  "ACCEPTED",
  "REJECTED",
  "DUPLICATE",
] as const;

export type ValidationStatus = (typeof VALIDATION_STATUSES)[number];

export const TIE_BREAKER_STATUSES = [
  "pending",
  "collecting",
  "validating",
  "completed",
] as const;

export type TieBreakerStatus = (typeof TIE_BREAKER_STATUSES)[number];

export interface CompetitionTeamMember {
  id: string;
  teamId: TeamId;
  memberName: string;
  memberOrder: number;
}

export interface CompetitionTeam {
  id: TeamId;
  gameId: string;
  teamName: string;
  teamOrder: number;
  totalScore: number;
  members: CompetitionTeamMember[];
}

export interface TeamQuestionState {
  id: string;
  gameRoundId: string;
  teamId: TeamId;
  questionSnapshot: GameQuestion;
  answerSnapshots: AnswerSnapshot[];
  questionOrder: number;
  status: TeamQuestionStatus;
  totalPoints: number;
  scoreSavedAt: number | null;
  answersRevealed: boolean;
}

export interface MemberAnswerState {
  id: string;
  teamQuestionId: string;
  memberId: string;
  submittedAnswer: string;
  matchedAnswerId: string | null;
  matchedAnswerText: string | null;
  awardedPoints: number;
  validationStatus: ValidationStatus;
  answerOrder: number;
  submittedAt: number;
  validatedAt: number | null;
}

export interface TieBreakerParticipant {
  teamId: TeamId;
  memberIds: string[];
}

export interface TieBreakerAnswerState {
  id: string;
  tieBreakerId: string;
  teamId: TeamId;
  memberId: string;
  submittedAnswer: string;
  matchedAnswerId: string | null;
  matchedAnswerText: string | null;
  awardedPoints: number;
  validationStatus: ValidationStatus;
  answerOrder: number;
  submittedAt: number;
  validatedAt: number | null;
}

export interface TieBreakerState {
  id: string;
  gameRoundId: string;
  attemptNumber: number;
  questionSnapshot: GameQuestion;
  answerSnapshots: AnswerSnapshot[];
  participatingTeams: TieBreakerParticipant[];
  answers: TieBreakerAnswerState[];
  answersRevealed: boolean;
  teamScores: Record<string, number>;
  winnerTeamId: TeamId | null;
  status: TieBreakerStatus;
  currentTurnIndex: number;
}

export interface CompetitionGameState {
  mode: "competition";
  gameId: string;
  name: string;
  gameStatus: CompetitionStatus;
  pausedFromState: CompetitionStatus | null;
  currentRoundId: string;
  currentRoundNumber: number;
  allowDuplicateQuestions: boolean;
  teams: CompetitionTeam[];
  teamQuestions: TeamQuestionState[];
  memberAnswers: MemberAnswerState[];
  /** Current team question being played, if any. */
  activeTeamQuestionId: string | null;
  /** Member currently expected to answer. */
  activeMemberId: string | null;
  pendingAnswerInput: string;
  tieBreakers: TieBreakerState[];
  activeTieBreakerId: string | null;
  /** Teams selected to advance after this round. */
  qualifiedTeamIds: TeamId[];
  createdAt: number;
  updatedAt: number;
}

export type CompetitionActionType =
  | "SUBMIT_MEMBER_ANSWER"
  | "EDIT_MEMBER_ANSWER"
  | "ACCEPT_ANSWER"
  | "REJECT_ANSWER"
  | "MANUAL_OVERRIDE"
  | "START_VALIDATION"
  | "REVEAL_ANSWERS"
  | "SAVE_QUESTION_SCORE"
  | "NEXT_QUESTION"
  | "NEXT_TEAM"
  | "START_TIE_BREAKER"
  | "SUBMIT_TIE_ANSWER"
  | "ACCEPT_TIE_ANSWER"
  | "REJECT_TIE_ANSWER"
  | "OVERRIDE_TIE_ANSWER"
  | "REVEAL_TIE_ANSWERS"
  | "COMPLETE_TIE_BREAKER"
  | "SELECT_QUALIFIED"
  | "CREATE_NEXT_ROUND"
  | "FINISH_GAME";

export const COMPETITION_ACTION_LABELS: Record<CompetitionActionType, string> = {
  SUBMIT_MEMBER_ANSWER: "Jawaban anggota dikirim",
  EDIT_MEMBER_ANSWER: "Jawaban anggota diedit",
  ACCEPT_ANSWER: "Jawaban diterima",
  REJECT_ANSWER: "Jawaban ditolak",
  MANUAL_OVERRIDE: "Override manual juri",
  START_VALIDATION: "Validasi dimulai",
  REVEAL_ANSWERS: "Kunci jawaban dibuka",
  SAVE_QUESTION_SCORE: "Skor pertanyaan disimpan",
  NEXT_QUESTION: "Pertanyaan berikutnya",
  NEXT_TEAM: "Tim berikutnya",
  START_TIE_BREAKER: "Babak rebutan dimulai",
  SUBMIT_TIE_ANSWER: "Jawaban rebutan dikirim",
  ACCEPT_TIE_ANSWER: "Jawaban rebutan diterima",
  REJECT_TIE_ANSWER: "Jawaban rebutan ditolak",
  OVERRIDE_TIE_ANSWER: "Override jawaban rebutan",
  REVEAL_TIE_ANSWERS: "Kunci rebutan dibuka",
  COMPLETE_TIE_BREAKER: "Babak rebutan selesai",
  SELECT_QUALIFIED: "Tim lolos dipilih",
  CREATE_NEXT_ROUND: "Babak berikutnya dibuat",
  FINISH_GAME: "Permainan selesai",
};

export type CompetitionEngineEvent =
  | { type: "GAME_STARTED" }
  | { type: "MEMBER_ANSWER_SUBMITTED"; memberId: string; answerId: string }
  | { type: "ANSWER_ACCEPTED"; answerId: string; points: number }
  | { type: "ANSWER_REJECTED"; answerId: string }
  | { type: "ANSWERS_REVEALED"; teamQuestionId: string }
  | { type: "SCORE_SAVED"; teamQuestionId: string; points: number }
  | { type: "TEAM_CHANGED"; teamId: TeamId }
  | { type: "QUESTION_CHANGED"; teamQuestionId: string }
  | { type: "ROUND_COMPLETE" }
  | { type: "TIE_DETECTED"; teamIds: TeamId[] }
  | { type: "TIE_BREAKER_STARTED"; tieBreakerId: string }
  | { type: "TIE_BREAKER_COMPLETED"; winnerTeamId: TeamId | null }
  | { type: "QUALIFIED_SELECTED"; teamIds: TeamId[] }
  | { type: "NEXT_ROUND_CREATED"; roundId: string }
  | { type: "GAME_COMPLETED" }
  | { type: "GAME_PAUSED" }
  | { type: "GAME_RESUMED" };

export type CompetitionEngineErrorCode =
  | "INVALID_STATE"
  | "INVALID_TRANSITION"
  | "INVALID_INPUT"
  | "INVALID_TEAM"
  | "INVALID_MEMBER"
  | "INVALID_QUESTION"
  | "INVALID_ANSWER"
  | "ANSWER_NOT_FOUND"
  | "ANSWER_ALREADY_SUBMITTED"
  | "ANSWER_ALREADY_VALIDATED"
  | "DUPLICATE_CANONICAL"
  | "SCORE_ALREADY_SAVED"
  | "NOT_ALL_ANSWERED"
  | "NOT_ALL_VALIDATED"
  | "NO_TIE"
  | "TIE_BREAKER_ACTIVE"
  | "GAME_NOT_ACTIVE"
  | "GAME_ALREADY_COMPLETED"
  | "UNKNOWN_ACTION";

export interface CompetitionEngineError {
  code: CompetitionEngineErrorCode;
  message: string;
}

export type CompetitionEngineResult =
  | { ok: true; state: CompetitionGameState; events: CompetitionEngineEvent[] }
  | { ok: false; error: CompetitionEngineError; events?: never };

/** Persistent rows (IndexedDB). */
export interface TeamRecord {
  id: string;
  gameId: string;
  teamName: string;
  teamOrder: number;
  totalScore: number;
}

export interface TeamMemberRecord {
  id: string;
  teamId: string;
  memberName: string;
  memberOrder: number;
}

export interface TeamQuestionRecord {
  id: string;
  gameRoundId: string;
  teamId: string;
  questionSnapshot: GameQuestion;
  answerSnapshots: AnswerSnapshot[];
  questionOrder: number;
  status: TeamQuestionStatus;
  totalPoints: number;
  scoreSavedAt: number | null;
  answersRevealed: boolean;
}

export interface MemberAnswerRecord {
  id: string;
  teamQuestionId: string;
  memberId: string;
  submittedAnswer: string;
  matchedAnswerId: string | null;
  matchedAnswerText: string | null;
  awardedPoints: number;
  validationStatus: ValidationStatus;
  answerOrder: number;
  submittedAt: number;
  validatedAt: number | null;
}

export interface TieBreakerRecord {
  id: string;
  gameRoundId: string;
  attemptNumber: number;
  questionSnapshot: GameQuestion;
  answerSnapshots: AnswerSnapshot[];
  participatingTeams: TieBreakerParticipant[];
  answers: TieBreakerAnswerState[];
  answersRevealed: boolean;
  teamScores: Record<string, number>;
  winnerTeamId: string | null;
  status: TieBreakerStatus;
  currentTurnIndex: number;
}

export interface CompetitionSetupTeamInput {
  teamName: string;
  members: string[];
  questionsCount: number;
}

export interface CompetitionSetupValues {
  name: string;
  teams: CompetitionSetupTeamInput[];
  allowDuplicateQuestions: boolean;
}
