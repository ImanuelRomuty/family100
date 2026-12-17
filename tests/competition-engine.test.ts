import { describe, expect, it } from "vitest";

import {
  acceptAnswer,
  advanceAfterScore,
  assignTeamQuestions,
  completeTieBreaker,
  createCompetitionGame,
  detectTopScoreTie,
  rankTeams,
  rejectAnswer,
  revealAnswers,
  revealTieAnswers,
  saveQuestionScore,
  startCompetition,
  startTieBreaker,
  startValidation,
  submitMemberAnswer,
  submitTieAnswer,
  acceptTieAnswer,
  selectQualifiedTeams,
  createNextRound,
  finishGame,
} from "@/engine/competition";
import { createId } from "@/lib/id";
import { COMPETITION_ANSWERS_REQUIRED } from "@/engine/competition/game-rules";
import { calculateQuestionScore } from "@/engine/competition/scoring";
import { defaultQuestion, travelAnswers } from "@/test-utils/engine-fixtures";
import type { AnswerSnapshot, CompetitionGameState } from "@/types";

function expectOk<S, E = unknown>(
  result: { ok: true; state: S; events?: E } | { ok: false; error: { message: string } },
): { ok: true; state: S; events?: E } {
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error(result.error.message);
  }
  return result;
}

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

function makeAssignedGame(memberCount = 2): CompetitionGameState {
  const created = expectOk(
    createCompetitionGame({
      gameId: "comp-1",
      name: "Kompetisi Uji",
      allowDuplicateQuestions: true,
      teams: [
        {
          id: "team-a",
          teamName: "Tim A",
          teamOrder: 0,
          members: Array.from({ length: memberCount }, (_, index) => ({
            id: `a-m${index + 1}`,
            memberName: `A${index + 1}`,
            memberOrder: index,
          })),
        },
        {
          id: "team-b",
          teamName: "Tim B",
          teamOrder: 1,
          members: Array.from({ length: memberCount }, (_, index) => ({
            id: `b-m${index + 1}`,
            memberName: `B${index + 1}`,
            memberOrder: index,
          })),
        },
      ],
    }),
  );

  const answersA = makeTenAnswers("q-a", "a");
  const answersB = makeTenAnswers("q-b", "b");

  const assigned = expectOk(
    assignTeamQuestions(created.state, [
      {
        teamId: "team-a",
        questions: [
          {
            questionSnapshot: { ...defaultQuestion, id: "q-a" },
            answerSnapshots: answersA,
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
    ]),
  );
  expect(assigned.state.gameStatus).toBe("READY");

  const started = expectOk(startCompetition(assigned.state));
  expect(started.state.gameStatus).toBe("COLLECTING_ANSWERS");
  expect(started.state.activeMemberId).toBe("a-m1");

  return started.state;
}

function answersForActiveQuestion(state: CompetitionGameState) {
  const tqId = state.activeTeamQuestionId!;
  return state.memberAnswers.filter((answer) => answer.teamQuestionId === tqId);
}

describe("competition setup", () => {
  it("creates, assigns, and starts collecting", () => {
    const state = makeAssignedGame();
    expect(state.teamQuestions).toHaveLength(2);
    expect(state.activeTeamQuestionId).toBeTruthy();
  });
});

describe("member answers", () => {
  it("rotates members and allows one answer per member", () => {
    let state = makeAssignedGame(2);

    let submit = expectOk(submitMemberAnswer(state, "Handphone"));
    expect(submit.state.activeMemberId).toBe("a-m2");

    submit = expectOk(submitMemberAnswer(submit.state, "Dompet"));
    expect(submit.state.activeMemberId).toBeNull();

    const duplicate = submitMemberAnswer(submit.state, "Tas");
    expect(duplicate.ok).toBe(false);
    if (!duplicate.ok) {
      expect(duplicate.error.code).toBe("INVALID_STATE");
    }

    expect(answersForActiveQuestion(submit.state)).toHaveLength(2);
  });
});

describe("validation and scoring", () => {
  it("accepts, rejects, and marks duplicate canonical answers", () => {
    let state = makeAssignedGame(2);

    state = expectOk(submitMemberAnswer(state, "Handphone")).state;
    state = expectOk(submitMemberAnswer(state, "HP")).state;

    state = expectOk(startValidation(state)).state;
    expect(state.gameStatus).toBe("VALIDATING");

    const pending = answersForActiveQuestion(state);
    const first = pending[0]!;
    const second = pending[1]!;

    state = expectOk(acceptAnswer(state, first.id, "a-1")).state;
    state = expectOk(acceptAnswer(state, second.id, "a-1")).state;

    const scored = calculateQuestionScore(answersForActiveQuestion(state));
    expect(scored).toBe(30);

    const dup = answersForActiveQuestion(state).find((answer) => answer.id === second.id);
    expect(dup?.validationStatus).toBe("DUPLICATE");
    expect(dup?.awardedPoints).toBe(0);
  });

  it("rejects answers without awarding points", () => {
    let state = makeAssignedGame(1);
    state = expectOk(submitMemberAnswer(state, "Salah")).state;
    state = expectOk(startValidation(state)).state;
    const only = answersForActiveQuestion(state)[0]!;
    state = expectOk(rejectAnswer(state, only.id)).state;
    expect(only.id).toBeTruthy();
    const rejected = answersForActiveQuestion(state)[0];
    expect(rejected?.validationStatus).toBe("REJECTED");
    expect(calculateQuestionScore(answersForActiveQuestion(state))).toBe(0);
  });

  it("saves question score only once and accumulates team totals", () => {
    let state = makeAssignedGame(1);
    state = expectOk(submitMemberAnswer(state, "Handphone")).state;
    state = expectOk(startValidation(state)).state;

    const only = answersForActiveQuestion(state)[0]!;
    state = expectOk(acceptAnswer(state, only.id, "a-1")).state;
    state = expectOk(revealAnswers(state)).state;
    state = expectOk(saveQuestionScore(state)).state;

    const tq = state.teamQuestions.find((item) => item.id === state.activeTeamQuestionId);
    expect(tq?.scoreSavedAt).not.toBeNull();
    expect(state.teams.find((team) => team.id === "team-a")?.totalScore).toBe(30);

    const again = saveQuestionScore(state);
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.error.code).toBe("SCORE_ALREADY_SAVED");
  });
});

describe("round completion and ties", () => {
  it("detects top-score ties and ranks teams", () => {
    const created = expectOk(
      createCompetitionGame({
        gameId: "comp-tie",
        name: "Tie Test",
        allowDuplicateQuestions: true,
        teams: [
          {
            id: "team-a",
            teamName: "A",
            teamOrder: 0,
            members: [{ id: "a-m1", memberName: "A1", memberOrder: 0 }],
          },
          {
            id: "team-b",
            teamName: "B",
            teamOrder: 1,
            members: [{ id: "b-m1", memberName: "B1", memberOrder: 0 }],
          },
        ],
      }),
    );

    const teams = created.state.teams.map((team, index) => ({
      ...team,
      totalScore: index === 0 ? 40 : 40,
    }));

    const tie = detectTopScoreTie(teams);
    expect(tie.isTie).toBe(true);
    expect(tie.teamIds).toEqual(["team-a", "team-b"]);

    const ranked = rankTeams(teams);
    expect(ranked[0]?.id).toBe("team-a");
  });

  it("runs tie breaker in alternating order and picks a winner", () => {
    let state = makeAssignedGame(1);

    const finishActiveQuestion = (answerText: string, answerKeyId: string) => {
      state = expectOk(submitMemberAnswer(state, answerText)).state;
      state = expectOk(startValidation(state)).state;
      const ma = answersForActiveQuestion(state)[0]!;
      state = expectOk(acceptAnswer(state, ma.id, answerKeyId)).state;
      state = expectOk(revealAnswers(state)).state;
      state = expectOk(saveQuestionScore(state)).state;
      const advanced = expectOk(advanceAfterScore(state));
      state = advanced.state;
      return advanced;
    };

    finishActiveQuestion("Handphone", "a-1");
    expect(state.teams.find((team) => team.id === "team-a")?.totalScore).toBe(30);

    const roundEnd = finishActiveQuestion("Handphone", "b-1");
    expect(state.teams.find((team) => team.id === "team-b")?.totalScore).toBe(30);
    expect(roundEnd.events?.some((event) => event.type === "TIE_DETECTED")).toBe(true);
    expect(state.gameStatus).toBe("ROUND_COMPLETE");
    const tbAnswers = makeTenAnswers("q-tb", "tb");
    state = expectOk(
      startTieBreaker(state, {
        questionSnapshot: { ...defaultQuestion, id: "q-tb" },
        answerSnapshots: tbAnswers,
        participatingTeamIds: ["team-a", "team-b"],
        memberIdsByTeam: {
          "team-a": ["a-m1"],
          "team-b": ["b-m1"],
        },
      }),
    ).state;

    const tb = state.tieBreakers[0]!;
    expect(tb.currentTurnIndex).toBe(0);

    state = expectOk(submitTieAnswer(state, "Handphone")).state;
    expect(state.tieBreakers[0]?.currentTurnIndex).toBe(1);

    state = expectOk(submitTieAnswer(state, "Dompet")).state;
    expect(state.tieBreakers[0]?.status).toBe("validating");

    const [firstTieAnswer, secondTieAnswer] = state.tieBreakers[0]!.answers;
    state = expectOk(acceptTieAnswer(state, firstTieAnswer!.id, "tb-1")).state;
    state = expectOk(acceptTieAnswer(state, secondTieAnswer!.id, "tb-2")).state;
    state = expectOk(revealTieAnswers(state)).state;
    state = expectOk(completeTieBreaker(state)).state;

    expect(state.tieBreakers[0]?.winnerTeamId).toBe("team-a");
    expect(state.teams.find((team) => team.id === "team-a")?.totalScore).toBe(60);
    expect(state.teams.find((team) => team.id === "team-b")?.totalScore).toBe(55);
  });

  it("selects qualified teams and creates a next round preserving scores", () => {
    let state = makeAssignedGame(1);
    state = expectOk(submitMemberAnswer(state, "Handphone")).state;
    state = expectOk(startValidation(state)).state;
    const only = answersForActiveQuestion(state)[0]!;
    state = expectOk(acceptAnswer(state, only.id, "a-1")).state;
    state = expectOk(revealAnswers(state)).state;
    state = expectOk(saveQuestionScore(state)).state;
    state = expectOk(advanceAfterScore(state)).state;
    // Team B still pending — force round complete via finishing B similarly
    state = expectOk(submitMemberAnswer(state, "Dompet")).state;
    state = expectOk(startValidation(state)).state;
    const bAnswer = answersForActiveQuestion(state)[0]!;
    state = expectOk(acceptAnswer(state, bAnswer.id, "b-2")).state;
    state = expectOk(revealAnswers(state)).state;
    state = expectOk(saveQuestionScore(state)).state;
    state = expectOk(advanceAfterScore(state)).state;
    expect(state.gameStatus).toBe("ROUND_COMPLETE");

    const priorScoreA = state.teams.find((team) => team.id === "team-a")?.totalScore ?? 0;
    const priorQuestions = state.teamQuestions.length;

    state = expectOk(selectQualifiedTeams(state, ["team-a", "team-b"])).state;
    expect(state.gameStatus).toBe("ADVANCEMENT");

    const answersNext = makeTenAnswers("q-next", "n");
    state = expectOk(
      createNextRound(state, {
        roundId: createId("round"),
        assignments: [
          {
            teamId: "team-a",
            questions: [
              {
                questionSnapshot: { ...defaultQuestion, id: "q-next-a" },
                answerSnapshots: answersNext,
              },
            ],
          },
          {
            teamId: "team-b",
            questions: [
              {
                questionSnapshot: { ...defaultQuestion, id: "q-next-b" },
                answerSnapshots: makeTenAnswers("q-next-b", "nb"),
              },
            ],
          },
        ],
      }),
    ).state;

    expect(state.currentRoundNumber).toBe(2);
    expect(state.teams.find((team) => team.id === "team-a")?.totalScore).toBe(priorScoreA);
    expect(state.teamQuestions.length).toBeGreaterThan(priorQuestions);
    expect(state.gameStatus).toBe("COLLECTING_ANSWERS");
    expect(finishGame(state).ok).toBe(false);
  });
});