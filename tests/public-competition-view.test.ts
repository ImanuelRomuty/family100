import { describe, expect, it } from "vitest";

import {
  assignTeamQuestions,
  createCompetitionGame,
  startCompetition,
  startValidation,
  submitMemberAnswer,
} from "@/engine/competition";
import { COMPETITION_ANSWERS_REQUIRED } from "@/engine/competition/game-rules";
import { toPublicCompetitionView } from "@/lib/public-competition-view";
import { defaultQuestion, travelAnswers } from "@/test-utils/engine-fixtures";
import type { AnswerSnapshot, CompetitionGameState } from "@/types";

function makeTenAnswers(questionId: string, prefix: string): AnswerSnapshot[] {
  const base = travelAnswers.map((answer, index) => ({
    ...answer,
    id: `${prefix}-${index + 1}`,
    questionId,
    aliases: [...answer.aliases],
  }));
  while (base.length < COMPETITION_ANSWERS_REQUIRED) {
    const n = base.length + 1;
    base.push({
      id: `${prefix}-extra-${n}`,
      questionId,
      answerText: `Jawaban ${n}`,
      aliases: [],
      points: Math.max(1, 12 - n),
      displayOrder: n,
    });
  }
  return base.slice(0, COMPETITION_ANSWERS_REQUIRED);
}

function makeCollectingGame(): CompetitionGameState {
  const created = createCompetitionGame({
    gameId: "comp-public",
    name: "Uji Publik",
    allowDuplicateQuestions: true,
    teams: [
      {
        id: "team-a",
        teamName: "Tim A",
        teamOrder: 0,
        members: [{ id: "a-m1", memberName: "A1", memberOrder: 0 }],
      },
      {
        id: "team-b",
        teamName: "Tim B",
        teamOrder: 1,
        members: [{ id: "b-m1", memberName: "B1", memberOrder: 0 }],
      },
    ],
  });
  expect(created.ok).toBe(true);
  if (!created.ok) throw new Error("setup failed");

  const answers = makeTenAnswers("q-a", "a");
  const answersB = makeTenAnswers("q-b", "b");
  const assigned = assignTeamQuestions(created.state, [
    {
      teamId: "team-a",
      questions: [
        {
          questionSnapshot: { ...defaultQuestion, id: "q-a" },
          answerSnapshots: answers,
        },
      ],
    },
    {
      teamId: "team-b",
      questions: [
        {
          questionSnapshot: { ...defaultQuestion, id: "q-b" },
          answerSnapshots: answersB,
        },
      ],
    },
  ]);
  expect(assigned.ok).toBe(true);
  if (!assigned.ok) throw new Error("assign failed");

  const started = startCompetition(assigned.state);
  expect(started.ok).toBe(true);
  if (!started.ok) throw new Error("start failed");
  return started.state;
}

function collectAliasStrings(state: CompetitionGameState): string[] {
  const question = state.teamQuestions.find((q) => q.id === state.activeTeamQuestionId);
  if (!question) return [];
  return question.answerSnapshots.flatMap((answer) => answer.aliases);
}

describe("public competition view", () => {
  it("never exposes aliases or unrevealed answer texts before reveal", () => {
    let state = makeCollectingGame();
    const aliases = collectAliasStrings(state);
    expect(aliases.length).toBeGreaterThan(0);

    const collectingView = toPublicCompetitionView(state);
    let serialized = JSON.stringify(collectingView);

    for (const alias of aliases) {
      expect(serialized).not.toContain(alias);
    }
    for (const slot of collectingView.answerKey) {
      expect(slot.answerText).toBeNull();
      expect(slot.points).toBeNull();
      expect(slot.revealed).toBe(false);
    }

    const afterSubmit = submitMemberAnswer(state, "tebakan publik");
    expect(afterSubmit.ok).toBe(true);
    if (!afterSubmit.ok) return;
    state = afterSubmit.state;

    serialized = JSON.stringify(toPublicCompetitionView(state));
    for (const alias of aliases) {
      expect(serialized).not.toContain(alias);
    }
    expect(serialized).not.toContain("Handphone");

    const validated = startValidation(state);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    state = validated.state;

    const validatingView = toPublicCompetitionView(state);
    serialized = JSON.stringify(validatingView);
    for (const alias of aliases) {
      expect(serialized).not.toContain(alias);
    }
    expect(validatingView.answerKey.every((slot) => slot.answerText === null)).toBe(true);
  });
});