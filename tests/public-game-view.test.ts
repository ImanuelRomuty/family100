import { describe, expect, it } from "vitest";

import { answer, makeFaceOffGame } from "@/test-utils/engine-fixtures";
import { publicViewLeaksSecrets, toDisplayGameState, toPublicGameView } from "@/lib/public-game-view";
import { parseGameState } from "@/validations/game";

describe("public game view", () => {
  it("hides unrevealed answers, aliases, pending input, and judge notes", () => {
    let game = makeFaceOffGame();
    game = {
      ...game,
      pendingAnswerInput: "rahasia juri",
      judgeDecisions: [
        {
          id: "dec-1",
          roundId: game.currentRoundId,
          kind: "reject",
          input: "tebakan salah",
          answerId: null,
          answerText: null,
          points: 0,
          teamId: "team-a",
          createdAt: Date.now(),
        },
      ],
    };

    const view = toPublicGameView(game);
    const serialized = JSON.stringify(view);

    expect(serialized).not.toContain("Handphone");
    expect(serialized).not.toContain("Ponsel");
    expect(serialized).not.toContain("rahasia juri");
    expect(serialized).not.toContain("tebakan salah");
    expect(publicViewLeaksSecrets(view, game)).toEqual([]);
    expect(view.slots.every((slot) => slot.answerText === null && slot.points === null)).toBe(true);
  });

  it("reveals only accepted answers on the public board", () => {
    let game = makeFaceOffGame();
    game = answer(game, "A", "HP");
    const view = toPublicGameView(game);
    const revealed = view.slots.find((slot) => slot.revealed);

    expect(revealed?.answerText).toBe("Handphone");
    expect(revealed?.points).toBe(30);
    expect(JSON.stringify(view)).not.toContain("Ponsel");
    expect(toDisplayGameState(game).answers.some((answer) => answer.aliases.length > 0)).toBe(false);
    expect(publicViewLeaksSecrets(view, game)).toEqual([]);
  });

  it("does not treat a revealed canonical answer as a leaked judge note", () => {
    let game = makeFaceOffGame();
    game = answer(game, "A", "Dompet");
    const view = toPublicGameView(game);

    expect(view.slots.some((slot) => slot.revealed && slot.answerText === "Dompet")).toBe(true);
    expect(publicViewLeaksSecrets(view, game)).toEqual([]);
  });

  it("does not treat an alias substring of a revealed answer as a leak", () => {
    let game = makeFaceOffGame();
    game = answer(game, "A", "Botol");
    const view = toPublicGameView(game);

    expect(view.slots.some((slot) => slot.revealed && slot.answerText === "Botol minum")).toBe(true);
    expect(JSON.stringify(view)).not.toContain('"Botol"');
    expect(publicViewLeaksSecrets(view, game)).toEqual([]);
  });
});

describe("legacy game state", () => {
  it("loads games saved before judgeDecisions existed", () => {
    const game = makeFaceOffGame();
    const { judgeDecisions: _removed, ...legacy } = game;
    void _removed;
    const parsed = parseGameState(legacy);
    expect(parsed?.judgeDecisions).toEqual([]);
  });
});
