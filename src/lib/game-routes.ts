import type { GameStatus } from "@/types";

export function encodeGameId(gameId: string): string {
  return encodeURIComponent(gameId);
}

export function gameSetupPath(gameId: string): string {
  return `/game/${encodeGameId(gameId)}/setup`;
}

export function gameJudgePath(gameId: string): string {
  return `/game/${encodeGameId(gameId)}/judge`;
}

export function gameDisplayPath(gameId: string): string {
  return `/game/${encodeGameId(gameId)}/display`;
}

export function gameResultPath(gameId: string): string {
  return `/game/${encodeGameId(gameId)}/result`;
}

export function continueGamePath(gameId: string, status: GameStatus): string {
  if (status === "GAME_COMPLETED") return gameResultPath(gameId);
  if (status === "SETUP" || status === "READY") return gameSetupPath(gameId);
  return gameJudgePath(gameId);
}

export function offlineJudgePath(gameId: string): string {
  return `/game/judge/play?id=${encodeGameId(gameId)}`;
}

export function offlineDisplayPath(gameId: string): string {
  return `/game/display/play?id=${encodeGameId(gameId)}`;
}

export function offlineSetupPath(gameId: string): string {
  return `/game/setup/play?id=${encodeGameId(gameId)}`;
}

export function offlineResultPath(gameId: string): string {
  return `/game/result/play?id=${encodeGameId(gameId)}`;
}
