import {
  createGame,
  startFaceOff,
  startGame,
  submitAnswer,
  confirmAnswer,
  startMainPlay,
  markWrongAnswer,
  awardRoundPoints,
  nextRound,
  addStrike,
  type EngineResult,
  type GameState,
  type RoundSnapshot,
} from "@/engine";
import type { AnswerSnapshot, GameQuestion } from "@/types";

export const defaultQuestion: GameQuestion = {
  id: "q-travel",
  questionText: "Sebutkan sesuatu yang biasa dibawa saat bepergian.",
  categoryId: "cat-daily",
  categoryName: "Sehari-hari",
  surveyCount: 100,
};

export const travelAnswers: AnswerSnapshot[] = [
  {
    id: "a-hp",
    questionId: defaultQuestion.id,
    answerText: "Handphone",
    aliases: ["HP", "Ponsel", "Telepon genggam"],
    points: 30,
    displayOrder: 1,
  },
  {
    id: "a-dompet",
    questionId: defaultQuestion.id,
    answerText: "Dompet",
    aliases: ["Wallet"],
    points: 25,
    displayOrder: 2,
  },
  {
    id: "a-kunci",
    questionId: defaultQuestion.id,
    answerText: "Kunci",
    aliases: ["Kunci rumah"],
    points: 20,
    displayOrder: 3,
  },
  {
    id: "a-botol",
    questionId: defaultQuestion.id,
    answerText: "Botol minum",
    aliases: ["Tumbler", "Botol"],
    points: 15,
    displayOrder: 4,
  },
  {
    id: "a-tas",
    questionId: defaultQuestion.id,
    answerText: "Tas",
    aliases: ["Ransel", "Backpack"],
    points: 10,
    displayOrder: 5,
  },
];

export function makeRoundSnapshot(overrides: Partial<RoundSnapshot> = {}): RoundSnapshot {
  return {
    roundId: `round-${overrides.roundNumber ?? 1}`,
    roundNumber: overrides.roundNumber ?? 1,
    question: overrides.question ?? { ...defaultQuestion },
    answers: overrides.answers ?? travelAnswers.map((a) => ({ ...a, aliases: [...a.aliases] })),
  };
}

export function makeGame(options: {
  totalRounds?: number;
  firstRound?: RoundSnapshot;
  teamAName?: string;
  teamBName?: string;
} = {}): GameState {
  const create = createGame({
    gameId: "game-test",
    teamAName: options.teamAName ?? "Tim A",
    teamBName: options.teamBName ?? "Tim B",
    totalRounds: options.totalRounds ?? 1,
    firstRound: options.firstRound ?? makeRoundSnapshot(),
  });
  if (!create.ok) throw new Error(create.error.message);
  const ready = startGame(create.state);
  if (!ready.ok) throw new Error(ready.error.message);
  return ready.state;
}

export function makeFaceOffGame(options: Parameters<typeof makeGame>[0] = {}): GameState {
  const started = startFaceOff(makeGame(options));
  if (!started.ok) throw new Error(started.error.message);
  return started.state;
}

export function expectOk(result: EngineResult<GameState>): GameState {
  if (!result.ok) {
    throw new Error(`Expected success but received ${result.error.code}: ${result.error.message}`);
  }
  return result.state;
}

export function answer(state: GameState, _team: "A" | "B", text: string): GameState {
  const submitted = submitAnswer(state, text);
  if (!submitted.ok) throw new Error(submitted.error.message);
  const submittedState = submitted.state;
  const confirmed = confirmAnswer(submittedState);
  return expectOk(confirmed);
}

export function wrong(state: GameState, text = "jawaban ngawur"): GameState {
  const submitted = submitAnswer(state, text);
  if (!submitted.ok) throw new Error(submitted.error.message);
  return expectOk(markWrongAnswer(submitted.state));
}

export function directStrike(state: GameState): GameState {
  return expectOk(addStrike(state));
}

export {
  submitAnswer,
  confirmAnswer,
  startMainPlay,
  markWrongAnswer,
  awardRoundPoints,
  nextRound,
  startFaceOff,
  startGame,
  createGame,
};
