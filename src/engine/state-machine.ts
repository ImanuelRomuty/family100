import type { GameStatus } from "@/types";

/**
 * High-level state transition graph. PAUSED is a reversible overlay handled by
 * pauseGame()/resumeGame() so it is deliberately excluded from this graph.
 */
export const ALLOWED_TRANSITIONS: Record<GameStatus, readonly GameStatus[]> = {
  SETUP: ["READY"],
  READY: ["FACE_OFF"],
  FACE_OFF: ["MAIN_PLAY", "ROUND_COMPLETED"],
  MAIN_PLAY: ["STEAL", "ROUND_COMPLETED", "PAUSED"],
  STEAL: ["ROUND_COMPLETED", "PAUSED"],
  ROUND_COMPLETED: ["FACE_OFF", "GAME_COMPLETED", "PAUSED"],
  GAME_COMPLETED: [],
  PAUSED: [],
};

export function canTransition(from: GameStatus, to: GameStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export const PAUSABLE_STATUSES: readonly GameStatus[] = [
  "READY",
  "FACE_OFF",
  "MAIN_PLAY",
  "STEAL",
  "ROUND_COMPLETED",
];

export function canPause(status: GameStatus): boolean {
  return PAUSABLE_STATUSES.includes(status);
}

export const ANSWERING_STATUSES: readonly GameStatus[] = ["FACE_OFF", "MAIN_PLAY", "STEAL"];

export function isAnsweringStatus(status: GameStatus): boolean {
  return ANSWERING_STATUSES.includes(status);
}
