"use client";

import { useLiveQuery } from "dexie-react-hooks";

import { listGames } from "@/database/repositories/games-repository";
import type { GameRecord } from "@/types";

export function useGames(): GameRecord[] | undefined {
  return useLiveQuery(() => listGames(), []);
}

export function activeGames(games: GameRecord[] | undefined): GameRecord[] {
  return (games ?? [])
    .filter((game) => game.status !== "GAME_COMPLETED")
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function completedGames(games: GameRecord[] | undefined): GameRecord[] {
  return (games ?? [])
    .filter((game) => game.status === "GAME_COMPLETED")
    .sort((a, b) => (b.finishedAt ?? b.updatedAt) - (a.finishedAt ?? a.updatedAt));
}
