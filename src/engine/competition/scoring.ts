import type { CompetitionTeam, MemberAnswerState } from "@/types";

export function calculateQuestionScore(answers: MemberAnswerState[]): number {
  return answers
    .filter((answer) => answer.validationStatus === "ACCEPTED")
    .reduce((total, answer) => total + answer.awardedPoints, 0);
}

export function detectTopScoreTie(teams: CompetitionTeam[]): {
  isTie: boolean;
  teamIds: string[];
  topScore: number;
} {
  if (teams.length === 0) {
    return { isTie: false, teamIds: [], topScore: 0 };
  }

  const topScore = Math.max(...teams.map((team) => team.totalScore));
  const tied = teams
    .filter((team) => team.totalScore === topScore)
    .sort((a, b) => a.teamOrder - b.teamOrder)
    .map((team) => team.id);

  return {
    isTie: tied.length >= 2,
    teamIds: tied.length >= 2 ? tied : [],
    topScore,
  };
}

export function rankTeams(teams: CompetitionTeam[]): CompetitionTeam[] {
  return [...teams].sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    return a.teamOrder - b.teamOrder;
  });
}