import type { GameState, TeamId } from "@/types";

import { calculateRevealedPoints } from "./game-rules";

/**
 * B5: Round Points are the sum of every revealed answer in the current round.
 * Scores are never increased by revealing an answer.
 */
export function calculateRoundPoints(
  state: Pick<GameState, "answers" | "revealedAnswerIds">,
): number {
  return calculateRevealedPoints(state);
}

/**
 * Low-level score helper. Only awardRoundPoints() in the game engine should
 * call this, after a round has been completed and confirmed by the host.
 */
export function addPointsToTeam(
  state: Pick<GameState, "teams">,
  teamId: TeamId,
  points: number,
): GameState["teams"] {
  return state.teams.map((team) =>
    team.id === teamId ? { ...team, score: team.score + points } : { ...team },
  );
}
