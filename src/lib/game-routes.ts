import type { GameMode } from "@/types";

export function encodeGameId(gameId: string): string {
  return encodeURIComponent(gameId);
}

export function classicSetupPath(): string {
  return "/game/setup?mode=classic";
}

export function competitionSetupPath(): string {
  return "/game/setup/competition";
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

export function gameLeaderboardPath(gameId: string): string {
  return `/game/${encodeGameId(gameId)}/leaderboard`;
}

export function gameTieBreakerPath(gameId: string): string {
  return `/game/${encodeGameId(gameId)}/tie-breaker`;
}

export function continueGamePath(
  gameId: string,
  status: string,
  mode: GameMode = "classic",
): string {
  if (status === "GAME_COMPLETED") return gameResultPath(gameId);
  if (status === "SETUP" || status === "READY") {
    return mode === "competition" ? gameSetupPath(gameId) : gameSetupPath(gameId);
  }
  if (mode === "competition" && status === "TIE_BREAKER") {
    return gameTieBreakerPath(gameId);
  }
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
