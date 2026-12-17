import type {
  CompetitionStatus,
  GameRecord,
  GameStatus,
  StealStatus,
  TeamId,
} from "@/types";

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

export const COMPETITION_STATUS_LABELS: Record<CompetitionStatus, string> = {
  SETUP: "Persiapan",
  READY: "Siap Dimulai",
  COLLECTING_ANSWERS: "Mengumpulkan Jawaban",
  VALIDATING: "Validasi Juri",
  REVEAL: "Pembukaan Kunci",
  QUESTION_SCORED: "Skor Tersimpan",
  ROUND_COMPLETE: "Babak Selesai",
  TIE_BREAKER: "Babak Rebutan",
  ADVANCEMENT: "Seleksi Lolos",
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

export function getStatusLabel(status: string, mode?: GameRecord["mode"]): string {
  if (mode === "competition") {
    return COMPETITION_STATUS_LABELS[status as CompetitionStatus] ?? status;
  }
  return GAME_STATUS_LABELS[status as GameStatus] ?? COMPETITION_STATUS_LABELS[status as CompetitionStatus] ?? status;
}

export function getActiveStatusHint(status: string, mode?: GameRecord["mode"]): string {
  if (mode === "competition") {
    const labels: Partial<Record<CompetitionStatus, string>> = {
      SETUP: "Konfigurasi kompetisi",
      READY: "Menunggu mulai",
      COLLECTING_ANSWERS: "Anggota menjawab",
      VALIDATING: "Juri memvalidasi",
      REVEAL: "Kunci dibuka",
      QUESTION_SCORED: "Lanjut pertanyaan/tim",
      ROUND_COMPLETE: "Ranking babak",
      TIE_BREAKER: "Babak rebutan",
      ADVANCEMENT: "Pilih tim lolos",
      GAME_COMPLETED: "Selesai",
      PAUSED: "Dijeda",
    };
    return labels[status as CompetitionStatus] ?? status;
  }
  return ACTIVE_STATUS_HINTS[status as GameStatus] ?? status;
}

export interface GameOutcome {
  isDraw: boolean;
  winnerId: TeamId | null;
  winnerName: string | null;
  winnerScore: number;
  loserName: string | null;
  loserScore: number;
}

export function getGameOutcome(game: Pick<GameRecord, "teamAName" | "teamBName" | "teamAScore" | "teamBScore" | "mode" | "state">): GameOutcome {
  if (game.mode === "competition" && game.state && "mode" in game.state && game.state.mode === "competition") {
    const teams = [...game.state.teams].sort((a, b) => b.totalScore - a.totalScore || a.teamOrder - b.teamOrder);
    const top = teams[0];
    const second = teams[1];
    if (!top) {
      return {
        isDraw: true,
        winnerId: null,
        winnerName: null,
        winnerScore: 0,
        loserName: null,
        loserScore: 0,
      };
    }
    const tied = teams.filter((t) => t.totalScore === top.totalScore);
    if (tied.length > 1) {
      return {
        isDraw: true,
        winnerId: null,
        winnerName: null,
        winnerScore: top.totalScore,
        loserName: null,
        loserScore: second?.totalScore ?? top.totalScore,
      };
    }
    return {
      isDraw: false,
      winnerId: top.id,
      winnerName: top.teamName,
      winnerScore: top.totalScore,
      loserName: second?.teamName ?? null,
      loserScore: second?.totalScore ?? 0,
    };
  }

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
  game: Pick<GameRecord, "teamAName" | "teamBName" | "mode" | "state">,
  teamId: TeamId | null,
): string {
  if (game.mode === "competition" && game.state && "mode" in game.state && game.state.mode === "competition") {
    return game.state.teams.find((t) => t.id === teamId)?.teamName ?? "—";
  }
  if (teamId === "team-a") return game.teamAName;
  if (teamId === "team-b") return game.teamBName;
  return "—";
}
