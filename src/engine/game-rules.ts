import {
  TEAM_A_ID,
  TEAM_B_ID,
  type FaceOffProgress,
  type GameState,
  type Team,
  type TeamId,
} from "@/types";

export const MIN_ANSWERS = 3;
export const MAX_ANSWERS = 10;
export const MAX_STRIKES = 3;
export const MIN_ROUNDS = 1;
export const MAX_ROUNDS = 10;
export const DEFAULT_ROUNDS = 5;
export const MIN_TEAM_NAME_LENGTH = 1;
export const MAX_TEAM_NAME_LENGTH = 28;
export const ROUND_START_TEAM_ID = TEAM_A_ID;

export const FACE_OFF_START_TEAM_ID = TEAM_A_ID;

export function getTeam(state: Pick<GameState, "teams">, teamId: TeamId | null): Team | null {
  if (!teamId) return null;
  return state.teams.find((team) => team.id === teamId) ?? null;
}

export function getTeamName(state: Pick<GameState, "teams">, teamId: TeamId | null): string {
  return getTeam(state, teamId)?.name ?? "—";
}

export function getOpponentTeamId(
  state: Pick<GameState, "teams">,
  teamId: TeamId,
): TeamId | null {
  return state.teams.find((team) => team.id !== teamId)?.id ?? null;
}

export function isTeamId(state: Pick<GameState, "teams">, teamId: TeamId | null): boolean {
  return Boolean(teamId && state.teams.some((team) => team.id === teamId));
}

export function otherTeamId(teamId: TeamId): TeamId {
  return teamId === TEAM_A_ID ? TEAM_B_ID : TEAM_A_ID;
}

export function getRevealedSet(state: Pick<GameState, "revealedAnswerIds">): Set<string> {
  return new Set(state.revealedAnswerIds);
}

export function getUnrevealedAnswers(state: Pick<GameState, "answers" | "revealedAnswerIds">) {
  const revealed = getRevealedSet(state);
  return state.answers.filter((answer) => !revealed.has(answer.id));
}

export function areAllAnswersRevealed(
  state: Pick<GameState, "answers" | "revealedAnswerIds">,
): boolean {
  return state.answers.length > 0 && state.answers.every((a) => state.revealedAnswerIds.includes(a.id));
}

export function calculateRevealedPoints(
  state: Pick<GameState, "answers" | "revealedAnswerIds">,
): number {
  const revealed = getRevealedSet(state);
  return state.answers.reduce((total, answer) => {
    return revealed.has(answer.id) ? total + answer.points : total;
  }, 0);
}

export function getFaceOffProgress(
  state: Pick<
    GameState,
    "answers" | "revealedAnswerIds" | "faceOffAnswers" | "teams"
  >,
): FaceOffProgress {
  const attemptsA = state.faceOffAnswers.filter((attempt) => attempt.teamId === TEAM_A_ID);
  const attemptsB = state.faceOffAnswers.filter((attempt) => attempt.teamId === TEAM_B_ID);
  const bothAttempted = attemptsA.length > 0 && attemptsB.length > 0;

  // With one answer each this is simply the value of that answer (B2). If a
  // tie forces additional answers, totals let a correct extra answer break it.
  const totalOf = (attempts: typeof state.faceOffAnswers) =>
    attempts.reduce((total, attempt) => (attempt.correct ? total + attempt.points : total), 0);

  const scoreA = totalOf(attemptsA);
  const scoreB = totalOf(attemptsB);

  let leaderTeamId: TeamId | null = null;
  let isTie = false;
  if (bothAttempted) {
    if (scoreA === scoreB) {
      isTie = true;
    } else {
      leaderTeamId = scoreA > scoreB ? TEAM_A_ID : TEAM_B_ID;
    }
  }

  const allAnswersRevealed = areAllAnswersRevealed(state);
  const answeringLocked = allAnswersRevealed || (bothAttempted && leaderTeamId !== null);
  const requiresManualChoice = bothAttempted && isTie;
  const readyForMainPlay =
    bothAttempted && (allAnswersRevealed || leaderTeamId !== null || isTie);

  return {
    attemptsA: attemptsA.length,
    attemptsB: attemptsB.length,
    bothAttempted,
    scoreA,
    scoreB,
    leaderTeamId,
    isTie,
    allAnswersRevealed,
    answeringLocked,
    readyForMainPlay,
    requiresManualChoice,
  };
}

export function getRoundWinnerLabel(state: GameState): Team | null {
  return getTeam(state, state.roundWinnerId);
}

export function roundStatusFromState(state: GameState) {
  const status = state.gameStatus === "PAUSED" ? state.pausedFromState : state.gameStatus;

  if (status === "READY" || status === "SETUP") {
    return "pending" as const;
  }

  if (
    status === "ROUND_COMPLETED" ||
    status === "GAME_COMPLETED"
  ) {
    return "completed" as const;
  }

  return "in_progress" as const;
}
