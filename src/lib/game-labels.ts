import type { GameRecord, GameStatus, StealStatus, TeamId } from "@/types";

export const GAME_STATUS_LABELS: Record<GameStatus, string> = {
  SETUP: "Persiapan",
  READY: "Siap Dimulai",
  FACE_OFF: "Face Off",
  MAIN_PLAY: "Main Play",
  STEAL: "Steal",
  ROUND_COMPLETED: "Ronde Selesai",
  GAME_COMPLETED: "Selesai",
  PAUSED: "Dijeda",
};

export const STEAL_STATUS_LABELS: Record<StealStatus, string> = {
  none: "Belum ada",
  in_progress: "Sedang berlangsung",
  won: "Berhasil",
  lost: "Gagal",
};

export const ACTIVE_STATUS_HINTS: Record<GameStatus, string> = {
  SETUP: "Belum dimulai",
  READY: "Menunggu ronde pertama",
  FACE_OFF: "Face off",
  MAIN_PLAY: "Main play",
  STEAL: "Kesempatan steal",
  ROUND_COMPLETED: "Menunggu konfirmasi poin",
  GAME_COMPLETED: "Selesai",
  PAUSED: "Dijeda",
};

export interface GameOutcome {
  isDraw: boolean;
  winnerId: TeamId | null;
  winnerName: string | null;
  winnerScore: number;
  loserName: string | null;
  loserScore: number;
}

export function getGameOutcome(game: Pick<GameRecord, "teamAName" | "teamBName" | "teamAScore" | "teamBScore">): GameOutcome {
  if (game.teamAScore === game.teamBScore) {
    return {
      isDraw: true,
      winnerId: null,
      winnerName: null,
      winnerScore: game.teamAScore,
      loserName: null,
      loserScore: game.teamBScore,
    };
  }

  const aWins = game.teamAScore > game.teamBScore;
  return {
    isDraw: false,
    winnerId: aWins ? "team-a" : "team-b",
    winnerName: aWins ? game.teamAName : game.teamBName,
    winnerScore: aWins ? game.teamAScore : game.teamBScore,
    loserName: aWins ? game.teamBName : game.teamAName,
    loserScore: aWins ? game.teamBScore : game.teamAScore,
  };
}

export function getTeamNameFromRecord(
  game: Pick<GameRecord, "teamAName" | "teamBName">,
  teamId: TeamId | null,
): string {
  if (teamId === "team-a") return game.teamAName;
  if (teamId === "team-b") return game.teamBName;
  return "—";
}
