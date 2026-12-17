import { TEAM_A_ID, TEAM_B_ID } from "@/types";
import type {
  FaceOffAttempt,
  GameState,
  GameStatus,
  RoundCompletionReason,
  StealStatus,
  TeamId,
} from "@/types";

export interface PublicTeamView {
  id: TeamId;
  name: string;
  score: number;
}

export interface PublicAnswerSlot {
  id: string;
  displayOrder: number;
  revealed: boolean;
  answerText: string | null;
  points: number | null;
}

/**
 * Projector-safe view of a game. Unrevealed answers, aliases, pending input,
 * match candidates, and judge notes are omitted at the data layer.
 */
export interface PublicGameView {
  gameId: string;
  gameStatus: GameStatus;
  pausedFromState: GameStatus | null;
  currentRound: number;
  totalRounds: number;
  questionText: string;
  categoryName: string;
  teams: PublicTeamView[];
  activeTeamId: TeamId | null;
  faceOffTeamId: TeamId | null;
  stealTeamId: TeamId | null;
  mainTeamId: TeamId | null;
  roundPoints: number;
  strikes: number;
  stealStatus: StealStatus;
  slots: PublicAnswerSlot[];
  roundWinnerId: TeamId | null;
  roundAwarded: boolean;
  roundCompletionReason: RoundCompletionReason | null;
  revealedCount: number;
  answerCount: number;
}

export function toPublicGameView(state: GameState): PublicGameView {
  const revealed = new Set(state.revealedAnswerIds);
  const slots = state.answers
    .slice()
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((answer, index) => {
      const isRevealed = revealed.has(answer.id);
      return {
        id: answer.id,
        displayOrder: answer.displayOrder || index + 1,
        revealed: isRevealed,
        answerText: isRevealed ? answer.answerText : null,
        points: isRevealed ? answer.points : null,
      };
    });

  return {
    gameId: state.gameId,
    gameStatus: state.gameStatus,
    pausedFromState: state.pausedFromState,
    currentRound: state.currentRound,
    totalRounds: state.totalRounds,
    questionText: state.currentQuestion.questionText,
    categoryName: state.currentQuestion.categoryName,
    teams: state.teams.map((team) => ({
      id: team.id,
      name: team.name,
      score: team.score,
    })),
    activeTeamId: state.activeTeamId,
    faceOffTeamId: state.faceOffTeamId,
    stealTeamId: state.stealTeamId,
    mainTeamId: state.mainTeamId,
    roundPoints: state.roundPoints,
    strikes: state.strikes,
    stealStatus: state.stealStatus,
    slots,
    roundWinnerId: state.roundWinnerId,
    roundAwarded: state.roundAwarded,
    roundCompletionReason: state.roundCompletionReason,
    revealedCount: slots.filter((slot) => slot.revealed).length,
    answerCount: slots.length,
  };
}

function includesExactJsonString(serialized: string, value: string): boolean {
  return Boolean(value) && serialized.includes(JSON.stringify(value));
}

export function publicViewLeaksSecrets(view: PublicGameView, state: GameState): string[] {
  const serialized = JSON.stringify(view);
  const leaks: string[] = [];
  const revealed = new Set(state.revealedAnswerIds);

  for (const answer of state.answers) {
    if (!revealed.has(answer.id) && includesExactJsonString(serialized, answer.answerText)) {
      leaks.push(`unrevealed:${answer.answerText}`);
    }
    for (const alias of answer.aliases) {
      if (includesExactJsonString(serialized, alias)) {
        leaks.push(`alias:${alias}`);
      }
    }
  }

  if (includesExactJsonString(serialized, state.pendingAnswerInput ?? "")) {
    leaks.push("pending-input");
  }

  const publicAnswerTexts = new Set(
    state.answers.filter((answer) => revealed.has(answer.id)).map((answer) => answer.answerText),
  );

  for (const decision of state.judgeDecisions ?? []) {
    if (
      includesExactJsonString(serialized, decision.input ?? "") &&
      !publicAnswerTexts.has(decision.input ?? "")
    ) {
      leaks.push(`decision:${decision.input}`);
    }
  }

  return leaks;
}

function publicFaceOffAttempts(state: GameState): FaceOffAttempt[] {
  const revealed = new Set(state.revealedAnswerIds);
  return state.faceOffAnswers.map((attempt) => ({
    id: attempt.id,
    teamId: attempt.teamId,
    input: "",
    answerId: attempt.correct && attempt.answerId && revealed.has(attempt.answerId) ? attempt.answerId : null,
    answerText: null,
    points: attempt.points,
    correct: attempt.correct,
    createdAt: attempt.createdAt,
  }));
}

/**
 * Builds a GameState that existing public-facing components can render without
 * carrying aliases, unrevealed answers, pending input, or judge notes.
 */
export function toDisplayGameState(state: GameState): GameState {
  const view = toPublicGameView(state);
  return {
    gameId: view.gameId,
    gameStatus: view.gameStatus,
    pausedFromState: view.pausedFromState,
    totalRounds: view.totalRounds,
    currentRound: view.currentRound,
    currentRoundId: state.currentRoundId,
    currentQuestion: {
      id: "public-question",
      questionText: view.questionText,
      categoryId: "public",
      categoryName: view.categoryName,
      surveyCount: 0,
    },
    answers: view.slots.map((slot) => ({
      id: slot.id,
      questionId: "public-question",
      answerText: slot.revealed && slot.answerText ? slot.answerText : "tersembunyi",
      aliases: [],
      points: slot.revealed && slot.points ? slot.points : 1,
      displayOrder: slot.displayOrder,
    })),
    teams: view.teams.map((team) => ({ ...team })),
    activeTeamId: view.activeTeamId,
    mainTeamId: view.mainTeamId,
    faceOffTeamId: view.faceOffTeamId,
    faceOffAnswers: publicFaceOffAttempts(state),
    roundPoints: view.roundPoints,
    strikes: view.strikes,
    revealedAnswerIds: view.slots.filter((slot) => slot.revealed).map((slot) => slot.id),
    stealStatus: view.stealStatus,
    stealTeamId: view.stealTeamId,
    roundWinnerId: view.roundWinnerId,
    roundAwarded: view.roundAwarded,
    roundCompletionReason: view.roundCompletionReason,
    pendingAnswerInput: "",
    judgeDecisions: [],
  };
}

export function displayTeamIds(): { teamA: string; teamB: string } {
  return { teamA: TEAM_A_ID, teamB: TEAM_B_ID };
}

