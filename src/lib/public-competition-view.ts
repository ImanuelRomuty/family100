import { rankTeams } from "@/engine/competition/scoring";
import type {
  CompetitionGameState,
  CompetitionStatus,
  MemberAnswerState,
  TeamId,
  ValidationStatus,
} from "@/types";

export interface PublicCompetitionTeam {
  id: TeamId;
  name: string;
  score: number;
  order: number;
}

export interface PublicMemberAnswer {
  id: string;
  memberName: string;
  submittedAnswer: string;
  validationStatus: ValidationStatus | "HIDDEN";
  awardedPoints: number | null;
  matchedAnswerText: string | null;
}

export interface PublicAnswerKeySlot {
  displayOrder: number;
  revealed: boolean;
  answerText: string | null;
  points: number | null;
}

export interface PublicCompetitionView {
  mode: "competition";
  gameId: string;
  name: string;
  gameStatus: CompetitionStatus;
  pausedFromState: CompetitionStatus | null;
  currentRoundNumber: number;
  teams: PublicCompetitionTeam[];
  activeTeamId: TeamId | null;
  activeTeamName: string | null;
  activeMemberName: string | null;
  questionText: string | null;
  categoryName: string | null;
  memberAnswers: PublicMemberAnswer[];
  questionTotalPoints: number | null;
  answerKey: PublicAnswerKeySlot[];
  answersRevealed: boolean;
  leaderboard: PublicCompetitionTeam[];
  tieBreakerActive: boolean;
  tieBreakerQuestion: string | null;
  winnerAnnouncement: string | null;
}

function memberName(state: CompetitionGameState, memberId: string): string {
  for (const team of state.teams) {
    const member = team.members.find((item) => item.id === memberId);
    if (member) return member.memberName;
  }
  return "—";
}

function sanitizeMemberAnswer(
  state: CompetitionGameState,
  answer: MemberAnswerState,
  showValidation: boolean,
): PublicMemberAnswer {
  return {
    id: answer.id,
    memberName: memberName(state, answer.memberId),
    submittedAnswer: answer.submittedAnswer,
    validationStatus: showValidation ? answer.validationStatus : "HIDDEN",
    awardedPoints: showValidation ? answer.awardedPoints : null,
    matchedAnswerText:
      showValidation && answer.validationStatus === "ACCEPTED"
        ? answer.matchedAnswerText
        : null,
  };
}

/**
 * Projector-safe competition view. Never includes aliases, unrevealed answer
 * keys, or judge matching candidates.
 */
export function toPublicCompetitionView(state: CompetitionGameState): PublicCompetitionView {
  const activeQuestion = state.teamQuestions.find((q) => q.id === state.activeTeamQuestionId);
  const activeTeam = state.teams.find((t) => t.id === activeQuestion?.teamId) ?? null;
  const activeMember = activeTeam?.members.find((m) => m.id === state.activeMemberId) ?? null;

  const showValidation =
    state.gameStatus === "VALIDATING" ||
    state.gameStatus === "REVEAL" ||
    state.gameStatus === "QUESTION_SCORED" ||
    state.gameStatus === "ROUND_COMPLETE" ||
    state.gameStatus === "TIE_BREAKER" ||
    state.gameStatus === "ADVANCEMENT" ||
    state.gameStatus === "GAME_COMPLETED";

  const answers = state.memberAnswers
    .filter((answer) => answer.teamQuestionId === state.activeTeamQuestionId)
    .sort((a, b) => a.answerOrder - b.answerOrder)
    .map((answer) => sanitizeMemberAnswer(state, answer, showValidation));

  const answersRevealed = Boolean(activeQuestion?.answersRevealed);
  const answerKey =
    activeQuestion?.answerSnapshots
      .slice()
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((answer) => ({
        displayOrder: answer.displayOrder,
        revealed: answersRevealed,
        answerText: answersRevealed ? answer.answerText : null,
        points: answersRevealed ? answer.points : null,
      })) ?? [];

  const leaderboard = rankTeams(state.teams).map((team) => ({
    id: team.id,
    name: team.teamName,
    score: team.totalScore,
    order: team.teamOrder,
  }));

  const activeTie = state.tieBreakers.find((t) => t.id === state.activeTieBreakerId);
  let winnerAnnouncement: string | null = null;
  if (state.gameStatus === "GAME_COMPLETED") {
    const top = leaderboard[0];
    const tied = leaderboard.filter((t) => t.score === top?.score);
    if (top && tied.length === 1) {
      winnerAnnouncement = `Pemenang: ${top.name} (${top.score} poin)`;
    } else if (top) {
      winnerAnnouncement = `Seri di puncak dengan ${top.score} poin`;
    }
  }

  return {
    mode: "competition",
    gameId: state.gameId,
    name: state.name,
    gameStatus: state.gameStatus,
    pausedFromState: state.pausedFromState,
    currentRoundNumber: state.currentRoundNumber,
    teams: state.teams
      .slice()
      .sort((a, b) => a.teamOrder - b.teamOrder)
      .map((team) => ({
        id: team.id,
        name: team.teamName,
        score: team.totalScore,
        order: team.teamOrder,
      })),
    activeTeamId: activeTeam?.id ?? null,
    activeTeamName: activeTeam?.teamName ?? null,
    activeMemberName: activeMember?.memberName ?? null,
    questionText: activeQuestion?.questionSnapshot.questionText ?? activeTie?.questionSnapshot.questionText ?? null,
    categoryName: activeQuestion?.questionSnapshot.categoryName ?? null,
    memberAnswers: answers,
    questionTotalPoints:
      showValidation && activeQuestion
        ? answers.reduce((sum, item) => sum + (item.awardedPoints ?? 0), 0)
        : null,
    answerKey,
    answersRevealed,
    leaderboard,
    tieBreakerActive: state.gameStatus === "TIE_BREAKER",
    tieBreakerQuestion: activeTie?.questionSnapshot.questionText ?? null,
    winnerAnnouncement,
  };
}
