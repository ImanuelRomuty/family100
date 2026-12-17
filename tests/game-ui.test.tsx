import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Scoreboard } from "@/components/game/scoreboard/scoreboard";
import { StrikeIndicator } from "@/components/game/strike/strike-indicator";
import { TurnIndicator } from "@/components/game/turn-indicator";
import {
  answer,
  expectOk,
  makeFaceOffGame,
  startMainPlay,
} from "@/test-utils/engine-fixtures";

afterEach(cleanup);

describe("StrikeIndicator", () => {
  it("renders three slots and marks only the earned strikes active", () => {
    const { rerender } = render(<StrikeIndicator strikes={0} />);
    expect(screen.getByLabelText("Strike: 0 dari 3")).toBeInTheDocument();
    expect(screen.getByTestId("strike-mark-1")).toHaveAttribute("data-active", "false");
    expect(screen.getByTestId("strike-mark-2")).toHaveAttribute("data-active", "false");

    rerender(<StrikeIndicator strikes={2} />);
    expect(screen.getByLabelText("Strike: 2 dari 3")).toBeInTheDocument();
    expect(screen.getByTestId("strike-mark-1")).toHaveAttribute("data-active", "true");
    expect(screen.getByTestId("strike-mark-2")).toHaveAttribute("data-active", "true");
    expect(screen.getByTestId("strike-mark-3")).toHaveAttribute("data-active", "false");
  });
});

describe("TurnIndicator", () => {
  it("shows the face-off turn, the Main Play team, and the steal opportunity", () => {
    let game = makeFaceOffGame();
    const { rerender } = render(<TurnIndicator game={game} />);
    expect(screen.getByText("Giliran Face Off")).toBeInTheDocument();
    expect(screen.getByText("Tim A")).toBeInTheDocument();

    game = answer(game, "A", "HP");
    game = answer(game, "B", "Dompet");
    game = expectOk(startMainPlay(game));
    rerender(<TurnIndicator game={game} />);
    expect(screen.getByText("Giliran Menjawab")).toBeInTheDocument();
    expect(screen.getByText("Tim A")).toBeInTheDocument();

    game = { ...game, gameStatus: "STEAL", stealTeamId: "team-b", activeTeamId: "team-b", strikes: 3 };
    rerender(<TurnIndicator game={game} />);
    expect(screen.getByText("Kesempatan Steal")).toBeInTheDocument();
    expect(screen.getByText("Tim B")).toBeInTheDocument();
  });
});

describe("Scoreboard", () => {
  it("shows both team names and highlights the active team without hiding the scores", () => {
    let game = makeFaceOffGame({ teamAName: "Keluarga Biru", teamBName: "Keluarga Emas" });
    game = answer(game, "A", "HP");
    game = answer(game, "B", "Dompet");
    game = expectOk(startMainPlay(game));
    game = { ...game, teams: game.teams.map((team) => ({ ...team, score: team.id === "team-b" ? 90 : 20 })) };

    render(<Scoreboard game={game} variant="mobile" />);
    expect(screen.getByText("Keluarga Biru")).toBeInTheDocument();
    expect(screen.getByText("Keluarga Emas")).toBeInTheDocument();
    expect(screen.getByLabelText("Papan skor")).toBeInTheDocument();
    const activeScores = screen.getAllByText("Giliran");
    expect(activeScores).toHaveLength(1);
    // Scores are rendered via AnimatedNumber; both values must be represented.
    expect(screen.getByText("90")).toBeInTheDocument();
    expect(screen.getByText("20")).toBeInTheDocument();
  });
});
