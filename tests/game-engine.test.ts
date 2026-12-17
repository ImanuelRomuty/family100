import { describe, expect, it } from "vitest";

import {
  awardRoundPoints,
  completeRound,
  confirmAnswer,
  createGame,
  getFaceOffProgress,
  manualOverride,
  markWrongAnswer,
  nextRound,
  pauseGame,
  resolveSteal,
  resumeGame,
  startFaceOff,
  startGame,
  startMainPlay,
  switchTeam,
  undoLastAction,
  type RoundSnapshot,
} from "@/engine";
import {
  answer,
  defaultQuestion,
  directStrike,
  expectOk,
  makeFaceOffGame,
  makeRoundSnapshot,
  submitAnswer as submit,
  wrong,
} from "@/test-utils/engine-fixtures";
import type { AnswerSnapshot } from "@/types";

function customRound(
  answers: Array<{ text: string; points: number }>,
  roundNumber = 1,
): RoundSnapshot {
  const answerSnapshots: AnswerSnapshot[] = answers.map((item, index) => ({
    id: `custom-${index + 1}`,
    questionId: "q-custom",
    answerText: item.text,
    aliases: [],
    points: item.points,
    displayOrder: index + 1,
  }));

  return makeRoundSnapshot({
    roundId: `round-${roundNumber}`,
    roundNumber,
    question: {
      ...defaultQuestion,
      id: "q-custom",
      questionText: "Pertanyaan uji khusus.",
    },
    answers: answerSnapshots,
  });
}

describe("game setup", () => {
  it("goes SETUP → READY → FACE_OFF", () => {
    const created = createGame({
      gameId: "g-1",
      teamAName: "A",
      teamBName: "B",
      totalRounds: 2,
      firstRound: makeRoundSnapshot(),
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.state.gameStatus).toBe("SETUP");

    const ready = startGame(created.state);
    expect(ready.ok).toBe(true);
    if (!ready.ok) return;
    expect(ready.state.gameStatus).toBe("READY");

    const faceOff = startFaceOff(ready.state);
    expect(faceOff.ok).toBe(true);
    if (!faceOff.ok) return;
    expect(faceOff.state.gameStatus).toBe("FACE_OFF");
    expect(faceOff.state.faceOffTeamId).toBe("team-a");
    expect(faceOff.state.teams.every((team) => team.score === 0)).toBe(true);
  });

  it("rejects invalid snapshots and wrong team names", () => {
    const shortRound = makeRoundSnapshot({ answers: makeRoundSnapshot().answers.slice(0, 2) });
    const shortResult = createGame({
      gameId: "g-2",
      teamAName: "A",
      teamBName: "B",
      totalRounds: 1,
      firstRound: shortRound,
    });
    expect(shortResult.ok).toBe(false);

    const noName = createGame({
      gameId: "g-3",
      teamAName: "  ",
      teamBName: "B",
      totalRounds: 1,
      firstRound: makeRoundSnapshot(),
    });
    expect(noName.ok).toBe(false);
    if (!noName.ok) expect(noName.error.code).toBe("INVALID_TEAM");
  });
});

describe("face off", () => {
  it("reveals answers, banks round points, and gives control to the higher answer", () => {
    let state = makeFaceOffGame();

    state = answer(state, "A", "HP");
    expect(state.revealedAnswerIds).toEqual(["a-hp"]);
    expect(state.roundPoints).toBe(30);
    expect(state.teams.find((team) => team.id === "team-a")?.score).toBe(0);
    expect(state.faceOffTeamId).toBe("team-b");

    state = answer(state, "B", "Dompet");
    expect(state.roundPoints).toBe(55);
    expect(state.faceOffTeamId).toBe("team-a");
    expect(state.gameStatus).toBe("FACE_OFF");

    const progress = getFaceOffProgress(state);
    expect(progress.bothAttempted).toBe(true);
    expect(progress.leaderTeamId).toBe("team-a");
    expect(progress.answeringLocked).toBe(true);

    // Once both teams have answered and one leads, no more face-off answers.
    const locked = submit(state, "Kunci");
    expect(locked.ok).toBe(false);
    if (!locked.ok) expect(locked.error.code).toBe("FACE_OFF_LOCKED");

    const mainPlay = startMainPlay(state);
    expect(mainPlay.ok).toBe(true);
    if (!mainPlay.ok) return;
    expect(mainPlay.state.gameStatus).toBe("MAIN_PLAY");
    expect(mainPlay.state.activeTeamId).toBe("team-a");
    expect(mainPlay.state.mainTeamId).toBe("team-a");
  });

  it("requires both teams to answer before starting Main Play", () => {
    let state = makeFaceOffGame();
    state = answer(state, "A", "HP");
    const result = startMainPlay(state);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("FACE_OFF_NOT_READY");
  });

  it("requires a manual choice in a tie, then allows extra answers to break it", () => {
    let state = makeFaceOffGame({
      firstRound: customRound([
        { text: "Satu", points: 20 },
        { text: "Dua", points: 20 },
        { text: "Tiga", points: 10 },
        { text: "Empat", points: 5 },
      ]),
    });

    state = answer(state, "A", "Satu");
    state = answer(state, "B", "Dua");
    expect(getFaceOffProgress(state).isTie).toBe(true);

    const manualMissing = startMainPlay(state);
    expect(manualMissing.ok).toBe(false);
    if (!manualMissing.ok) expect(manualMissing.error.code).toBe("TIE_REQUIRES_MANUAL_TEAM");

    const manual = startMainPlay(state, "team-b");
    expect(manual.ok).toBe(true);
    if (manual.ok) expect(manual.state.mainTeamId).toBe("team-b");

    // Additional answer: Team A gets the next correct answer and becomes leader.
    const extra = answer(state, "A", "Tiga");
    expect(extra.gameStatus).toBe("FACE_OFF");
    expect(extra.revealedAnswerIds).toHaveLength(3);
    expect(getFaceOffProgress(extra).leaderTeamId).toBe("team-a");
    expect(getFaceOffProgress(extra).answeringLocked).toBe(true);
    const extraMain = startMainPlay(extra);
    expect(extraMain.ok).toBe(true);
    if (extraMain.ok) expect(extraMain.state.mainTeamId).toBe("team-a");
  });

  it("does not let manual selection override a higher answer", () => {
    let state = makeFaceOffGame();
    state = answer(state, "A", "HP");
    state = answer(state, "B", "Dompet");
    const result = startMainPlay(state, "team-b");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("MANUAL_OVERRIDE_NOT_ALLOWED");
  });

  it("prevents revealing an already-found answer again", () => {
    let state = makeFaceOffGame();
    state = answer(state, "A", "HP");
    const before = state;
    const submitted = submit(state, "Ponsel");
    expect(submitted.ok).toBe(true);
    if (!submitted.ok) return;
    const confirmed = confirmAnswer(submitted.state);
    expect(confirmed.ok).toBe(false);
    if (!confirmed.ok) expect(confirmed.error.code).toBe("ANSWER_ALREADY_REVEALED");
    expect(before.roundPoints).toBe(30);
    expect(before.revealedAnswerIds).toEqual(["a-hp"]);
  });
});

describe("main play and strikes", () => {
  it("reveals answers into round points without touching team scores", () => {
    let state = makeFaceOffGame();
    state = answer(state, "A", "HP");
    state = answer(state, "B", "Dompet");
    state = expectOk(startMainPlay(state));
    state = answer(state, "A", "Kunci");

    expect(state.gameStatus).toBe("MAIN_PLAY");
    expect(state.roundPoints).toBe(75);
    expect(state.teams.map((team) => team.score)).toEqual([0, 0]);
  });

  it("gives strikes for wrong answers and starts steal on the third", () => {
    let state = makeFaceOffGame();
    state = answer(state, "A", "HP");
    state = answer(state, "B", "Dompet");
    state = expectOk(startMainPlay(state));

    state = wrong(state);
    expect(state.strikes).toBe(1);
    expect(state.gameStatus).toBe("MAIN_PLAY");
    state = wrong(state);
    expect(state.strikes).toBe(2);
    expect(state.gameStatus).toBe("MAIN_PLAY");

    const third = submit(state, "tidak ada");
    expect(third.ok).toBe(true);
    if (!third.ok) return;
    const after = markWrongAnswer(third.state);
    expect(after.ok).toBe(true);
    if (!after.ok) return;

    expect(after.state.gameStatus).toBe("STEAL");
    expect(after.state.strikes).toBe(3);
    expect(after.state.stealTeamId).toBe("team-b");
    expect(after.state.mainTeamId).toBe("team-a");
    expect(after.state.activeTeamId).toBe("team-b");
    expect(after.events.map((event) => event.type)).toContain("STEAL_STARTED");
  });

  it("supports direct strikes and pauses the game", () => {
    let state = makeFaceOffGame();
    state = answer(state, "A", "HP");
    state = answer(state, "B", "Dompet");
    state = expectOk(startMainPlay(state));

    const paused = pauseGame(state);
    expect(paused.ok).toBe(true);
    if (!paused.ok) return;
    expect(paused.state.gameStatus).toBe("PAUSED");
    expect(paused.state.pausedFromState).toBe("MAIN_PLAY");

    const blocked = submit(paused.state, "Kunci");
    expect(blocked.ok).toBe(false);

    const resumed = resumeGame(paused.state);
    expect(resumed.ok).toBe(true);
    if (!resumed.ok) return;
    expect(resumed.state.gameStatus).toBe("MAIN_PLAY");

    const afterStrike = directStrike(resumed.state);
    expect(afterStrike.strikes).toBe(1);
  });

  it("switches the active/main team only during Main Play", () => {
    let state = makeFaceOffGame();
    const faceOffSwitch = switchTeam(state);
    expect(faceOffSwitch.ok).toBe(false);

    state = answer(state, "A", "HP");
    state = answer(state, "B", "Dompet");
    state = expectOk(startMainPlay(state));
    const switched = switchTeam(state);
    expect(switched.ok).toBe(true);
    if (!switched.ok) return;
    expect(switched.state.activeTeamId).toBe("team-b");
    expect(switched.state.mainTeamId).toBe("team-b");
  });

  it("returns failure when a complete is attempted early or twice", () => {
    let state = makeFaceOffGame();
    state = answer(state, "A", "HP");
    state = answer(state, "B", "Dompet");
    state = expectOk(startMainPlay(state));

    const early = completeRound(state, "team-a");
    expect(early.ok).toBe(false);
    if (!early.ok) expect(early.error.code).toBe("ROUND_NOT_COMPLETE");

    state = answer(state, "A", "Kunci");
    state = answer(state, "A", "Botol minum");
    const beforeLast = state;
    state = answer(state, "A", "Tas");
    expect(state.gameStatus).toBe("ROUND_COMPLETED");
    expect(state.roundWinnerId).toBe("team-a");
    expect(state.roundCompletionReason).toBe("all_answers_revealed");

    const wrongWinner = completeRound(beforeLast, "team-b");
    expect(wrongWinner.ok).toBe(false);
  });
});

describe("steal and scoring", () => {
  it("awards all round points to the stealing team only after confirmation", () => {
    let state = makeFaceOffGame();
    state = answer(state, "A", "HP");
    state = answer(state, "B", "Dompet");
    state = expectOk(startMainPlay(state));
    state = answer(state, "A", "Kunci");
    expect(state.roundPoints).toBe(75);

    state = directStrike(state);
    state = directStrike(state);
    state = directStrike(state);
    expect(state.gameStatus).toBe("STEAL");
    expect(state.mainTeamId).toBe("team-a");
    expect(state.stealTeamId).toBe("team-b");

    state = answer(state, "B", "Botol minum");
    expect(state.gameStatus).toBe("ROUND_COMPLETED");
    expect(state.roundPoints).toBe(90);
    expect(state.roundWinnerId).toBe("team-b");
    expect(state.roundCompletionReason).toBe("steal_success");
    expect(state.roundAwarded).toBe(false);
    expect(state.teams.map((team) => team.score)).toEqual([0, 0]);

    const awarded = awardRoundPoints(state);
    expect(awarded.ok).toBe(true);
    if (!awarded.ok) return;
    expect(awarded.state.teams.find((team) => team.id === "team-b")?.score).toBe(90);
    expect(awarded.state.teams.find((team) => team.id === "team-a")?.score).toBe(0);
    expect(awarded.state.roundAwarded).toBe(true);

    const twice = awardRoundPoints(awarded.state);
    expect(twice.ok).toBe(false);
    if (!twice.ok) expect(twice.error.code).toBe("ROUND_ALREADY_AWARDED");

    const finished = nextRound(awarded.state);
    expect(finished.ok).toBe(true);
    if (!finished.ok) return;
    expect(finished.state.gameStatus).toBe("GAME_COMPLETED");
    expect(finished.state.teams.find((team) => team.id === "team-b")?.score).toBe(90);
  });

  it("gives the round to the main team when the steal fails", () => {
    let state = makeFaceOffGame();
    state = answer(state, "A", "HP");
    state = answer(state, "B", "Dompet");
    state = expectOk(startMainPlay(state));

    state = directStrike(state);
    state = directStrike(state);
    state = directStrike(state);
    expect(state.gameStatus).toBe("STEAL");

    state = wrong(state, "jawaban salah");
    expect(state.gameStatus).toBe("ROUND_COMPLETED");
    expect(state.roundWinnerId).toBe("team-a");
    expect(state.roundCompletionReason).toBe("steal_failed");
    expect(state.roundPoints).toBe(55);
    expect(state.roundAwarded).toBe(false);

    state = expectOk(awardRoundPoints(state));
    expect(state.teams.find((team) => team.id === "team-a")?.score).toBe(55);
    expect(state.teams.find((team) => team.id === "team-b")?.score).toBe(0);
  });

  it("awards the main team when every answer is found before three strikes", () => {
    let state = makeFaceOffGame();
    state = answer(state, "A", "HP");
    state = answer(state, "B", "Dompet");
    state = expectOk(startMainPlay(state));

    state = answer(state, "A", "Kunci");
    state = answer(state, "A", "Botol minum");
    expect(state.gameStatus).toBe("MAIN_PLAY");
    state = answer(state, "A", "Tas");

    expect(state.gameStatus).toBe("ROUND_COMPLETED");
    expect(state.roundWinnerId).toBe("team-a");
    expect(state.roundCompletionReason).toBe("all_answers_revealed");
    expect(state.strikes).toBe(0);
    expect(state.roundAwarded).toBe(false);

    state = expectOk(awardRoundPoints(state));
    expect(state.teams.find((team) => team.id === "team-a")?.score).toBe(100);
  });

  it("restricts resolveSteal to resolved steals and requires points before next round", () => {
    let state = makeFaceOffGame();
    state = answer(state, "A", "HP");
    state = answer(state, "B", "Dompet");
    state = expectOk(startMainPlay(state));
    state = directStrike(state);
    state = directStrike(state);
    state = directStrike(state);

    const resolved = resolveSteal(state, false);
    expect(resolved.ok).toBe(true);
    if (!resolved.ok) return;
    expect(resolved.state.roundWinnerId).toBe("team-a");

    const unresolved = resolveSteal(state, true);
    expect(unresolved.ok).toBe(true);
    expect(resolveSteal(state, true).ok).toBe(true);

    const tooEarly = nextRound(state);
    expect(tooEarly.ok).toBe(false);
    if (!tooEarly.ok) expect(tooEarly.error.code).toBe("INVALID_STATE");

    const noAward = nextRound(resolved.state);
    expect(noAward.ok).toBe(false);
    if (!noAward.ok) expect(noAward.error.code).toBe("ROUND_NOT_AWARDED");
  });
});

describe("rounds and undo", () => {
  it("advances to the next round with a fresh board and finishes the game", () => {
    let state = makeFaceOffGame({
      totalRounds: 2,
      firstRound: customRound(
        [
          { text: "Satu", points: 30 },
          { text: "Dua", points: 25 },
          { text: "Tiga", points: 20 },
        ],
        1,
      ),
    });

    state = answer(state, "A", "Satu");
    state = answer(state, "B", "Dua");
    state = expectOk(startMainPlay(state));
    state = answer(state, "A", "Tiga");
    expect(state.gameStatus).toBe("ROUND_COMPLETED");
    state = expectOk(awardRoundPoints(state));
    expect(state.teams.find((team) => team.id === "team-a")?.score).toBe(75);

    const missingSnapshot = nextRound(state);
    expect(missingSnapshot.ok).toBe(false);

    const secondRound = customRound(
      [
        { text: "Empat", points: 40 },
        { text: "Lima", points: 30 },
        { text: "Enam", points: 10 },
      ],
      2,
    );
    const next = nextRound(state, secondRound);
    expect(next.ok).toBe(true);
    if (!next.ok) return;
    state = next.state;
    expect(state.gameStatus).toBe("FACE_OFF");
    expect(state.currentRound).toBe(2);
    expect(state.currentQuestion.questionText).toBe("Pertanyaan uji khusus.");
    expect(state.revealedAnswerIds).toEqual([]);
    expect(state.strikes).toBe(0);
    expect(state.roundPoints).toBe(0);
    expect(state.teams.find((team) => team.id === "team-a")?.score).toBe(75);
    expect(state.activeTeamId).toBeNull();

    state = answer(state, "A", "Empat");
    state = answer(state, "B", "Lima");
    state = expectOk(startMainPlay(state));
    state = answer(state, "A", "Enam");
    state = expectOk(awardRoundPoints(state));
    expect(state.teams.find((team) => team.id === "team-a")?.score).toBe(155);

    const final = nextRound(state);
    expect(final.ok).toBe(true);
    if (!final.ok) return;
    expect(final.state.gameStatus).toBe("GAME_COMPLETED");
    expect(final.state.currentRound).toBe(2);
  });

  it("restores the exact previous snapshot via undoLastAction", () => {
    let state = makeFaceOffGame();
    state = answer(state, "A", "HP");
    state = answer(state, "B", "Dompet");
    state = expectOk(startMainPlay(state));
    const before = state;
    state = answer(state, "A", "Kunci");
    expect(state.roundPoints).toBe(75);

    const undone = undoLastAction(state, before);
    expect(undone.ok).toBe(true);
    if (!undone.ok) return;
    expect(undone.state).toEqual(before);
    expect(undone.state.roundPoints).toBe(55);
    expect(undone.state.revealedAnswerIds).toEqual(["a-hp", "a-dompet"]);

    const wrongGame = undoLastAction(state, { ...before, gameId: "other-game" });
    expect(wrongGame.ok).toBe(false);
  });

  it("keeps scores immutable when wrong answers are rejected early", () => {
    let state = makeFaceOffGame();
    state = answer(state, "A", "HP");
    state = answer(state, "B", "Dompet");
    state = expectOk(startMainPlay(state));
    const submitted = submit(state, "handphonee");
    expect(submitted.ok).toBe(true);
    if (!submitted.ok) return;
    const confirmed = confirmAnswer(submitted.state);
    expect(confirmed.ok).toBe(false);
    if (!confirmed.ok) expect(confirmed.error.code).toBe("ANSWER_NOT_MATCHED");

    const beforeAward = expectOk(markWrongAnswer(submitted.state));
    expect(beforeAward.strikes).toBe(1);
    expect(beforeAward.teams.map((team) => team.score)).toEqual([0, 0]);
  });
});

describe("judge override", () => {
  it("accepts a non-matching answer by binding it to a canonical answer", () => {
    let state = makeFaceOffGame();
    const submitted = submit(state, "kendaraan roda dua");
    expect(submitted.ok).toBe(true);
    if (!submitted.ok) return;

    const unmatched = confirmAnswer(submitted.state);
    expect(unmatched.ok).toBe(false);

    state = expectOk(manualOverride(submitted.state, "a-hp"));
    expect(state.revealedAnswerIds).toContain("a-hp");
    expect(state.roundPoints).toBe(30);
    expect(state.judgeDecisions.some((decision) => decision.kind === "manual_override")).toBe(true);
    expect(state.judgeDecisions.at(-1)?.input).toBe("kendaraan roda dua");
  });

  it("records accept and reject decisions without leaking them as auto-reveals", () => {
    let state = makeFaceOffGame();
    state = answer(state, "A", "HP");
    expect(state.judgeDecisions.some((decision) => decision.kind === "accept")).toBe(true);
    state = wrong(state, "bukan jawaban");
    expect(state.judgeDecisions.some((decision) => decision.kind === "reject")).toBe(true);
  });
});
