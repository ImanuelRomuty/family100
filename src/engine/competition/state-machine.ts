import type { CompetitionStatus } from "@/types";

/**
 * High-level competition transition graph. PAUSED is a reversible overlay
 * handled by pauseGame()/resumeGame() and is excluded from this graph.
 */
export const ALLOWED_TRANSITIONS: Record<CompetitionStatus, readonly CompetitionStatus[]> = {
  SETUP: ["READY"],
  READY: ["COLLECTING_ANSWERS"],
  COLLECTING_ANSWERS: ["VALIDATING"],
  VALIDATING: ["REVEAL"],
  REVEAL: ["QUESTION_SCORED"],
  QUESTION_SCORED: ["COLLECTING_ANSWERS", "ROUND_COMPLETE"],
  ROUND_COMPLETE: ["TIE_BREAKER", "ADVANCEMENT", "GAME_COMPLETED"],
  TIE_BREAKER: ["ROUND_COMPLETE", "ADVANCEMENT"],
  ADVANCEMENT: ["SETUP", "READY", "GAME_COMPLETED"],
  GAME_COMPLETED: [],
  PAUSED: [],
};

export function canTransition(from: CompetitionStatus, to: CompetitionStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export const PAUSABLE_COMPETITION_STATUSES: readonly CompetitionStatus[] = [
  "READY",
  "COLLECTING_ANSWERS",
  "VALIDATING",
  "REVEAL",
  "QUESTION_SCORED",
  "ROUND_COMPLETE",
  "TIE_BREAKER",
  "ADVANCEMENT",
];

export function canPauseCompetition(status: CompetitionStatus): boolean {
  return PAUSABLE_COMPETITION_STATUSES.includes(status);
}