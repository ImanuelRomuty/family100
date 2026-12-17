import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { AnswerInput } from "@/components/game/answer-input/answer-input";
import { useGameStore } from "@/stores/game-store";
import {
  answer as answerRound,
  makeFaceOffGame,
} from "@/test-utils/engine-fixtures";
import type { GameState } from "@/types";

function Harness() {
  const game = useGameStore((state) => state.game);
  const busy = useGameStore((state) => state.busy);
  if (!game) return null;
  return <AnswerInput game={game} busy={busy} />;
}

function setStoreGame(game: GameState) {
  useGameStore.setState({
    gameId: game.gameId,
    game,
    actionHistory: [],
    loading: false,
    hydrated: true,
    busy: false,
    error: null,
  });
}

beforeEach(() => {
  setStoreGame(makeFaceOffGame());
});

afterEach(() => {
  cleanup();
  useGameStore.setState({
    gameId: null,
    game: null,
    actionHistory: [],
    loading: false,
    hydrated: false,
    busy: false,
    error: null,
  });
});

describe("AnswerInput (React Testing Library)", () => {
  it("matches an alias, shows the canonical candidate, and offers confirmation", async () => {
    render(<Harness />);

    const checkButton = screen.getByTestId("check-answer");
    expect(checkButton).toBeDisabled();

    const input = screen.getByTestId("answer-input");
    fireEvent.change(input, { target: { value: "  HP! " } });
    expect(checkButton).toBeEnabled();
    fireEvent.click(checkButton);

    expect(await screen.findByText("Cocok dengan jawaban")).toBeInTheDocument();
    expect(screen.getByText("Handphone")).toBeInTheDocument();
    expect(screen.getByTestId("confirm-answer")).toHaveTextContent("Konfirmasi Jawaban");
    expect(screen.getByTestId("mark-wrong")).toBeInTheDocument();

    // Editing after checking hides the stale candidate until the host checks again.
    fireEvent.change(input, { target: { value: "Dompet" } });
    expect(screen.queryByText("Cocok dengan jawaban")).not.toBeInTheDocument();
    expect(screen.queryByTestId("confirm-answer")).not.toBeInTheDocument();
    expect(screen.getByTestId("check-answer")).toBeEnabled();
  });

  it("shows a not-found status and allows marking the answer wrong", async () => {
    render(<Harness />);

    fireEvent.change(screen.getByTestId("answer-input"), {
      target: { value: "handphonee" },
    });
    fireEvent.click(screen.getByTestId("check-answer"));

    expect(await screen.findByText("Jawaban tidak ditemukan")).toBeInTheDocument();
    expect(screen.queryByTestId("confirm-answer")).not.toBeInTheDocument();
    expect(screen.getByTestId("mark-wrong")).toBeInTheDocument();
    expect(screen.getByTestId("manual-override")).toBeDisabled();
  });

  it("reports duplicates without offering confirmation, so points cannot be scored twice", async () => {
    let game = makeFaceOffGame();
    game = answerRound(game, "A", "HP");
    setStoreGame(game);

    render(<Harness />);
    fireEvent.change(screen.getByTestId("answer-input"), {
      target: { value: "Ponsel" },
    });
    fireEvent.click(screen.getByTestId("check-answer"));

    expect(await screen.findByText("Jawaban sudah dibuka")).toBeInTheDocument();
    expect(screen.queryByTestId("confirm-answer")).not.toBeInTheDocument();
    expect(screen.queryByTestId("mark-wrong")).not.toBeInTheDocument();
    expect(screen.getByTestId("match-result")).toHaveTextContent(/sudah ada di papan/i);
  });

  it("disables the input in a phase that does not accept answers", () => {
    const game = makeFaceOffGame();
    const paused = { ...game, gameStatus: "PAUSED" as const, pausedFromState: "FACE_OFF" as const };
    setStoreGame(paused);
    render(<Harness />);
    expect(screen.getByTestId("answer-input")).toBeDisabled();
    expect(screen.getByTestId("check-answer")).toBeDisabled();
    expect(screen.getByText("Input terkunci")).toBeInTheDocument();
  });
});
