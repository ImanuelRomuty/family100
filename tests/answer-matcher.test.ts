import { describe, expect, it } from "vitest";

import { matchAnswer, normalizeAnswerText } from "@/engine/answer-matcher";
import { travelAnswers } from "@/test-utils/engine-fixtures";

describe("answer matching", () => {
  it("normalises case, whitespace, punctuation and diacritics", () => {
    expect(normalizeAnswerText("  HandPhone!!! ")).toBe("handphone");
    expect(normalizeAnswerText("Telepon   genggam")).toBe("telepon genggam");
    expect(normalizeAnswerText("café")).toBe("cafe");
    expect(normalizeAnswerText("  ")).toBe("");
  });

  it("matches canonical answers and accepted aliases exactly", () => {
    const canonical = matchAnswer("handphone", travelAnswers, []);
    expect(canonical.status).toBe("match");
    expect(canonical.candidates.map((candidate) => candidate.answerId)).toEqual(["a-hp"]);
    expect(canonical.candidates[0]?.matchedBy).toBe("canonical");

    const alias = matchAnswer("  HP! ", travelAnswers, []);
    expect(alias.status).toBe("match");
    expect(alias.candidates[0]).toMatchObject({
      answerId: "a-hp",
      points: 30,
      matchedBy: "alias",
    });
  });

  it("does not use fuzzy matching in the MVP", () => {
    expect(matchAnswer("handphonee", travelAnswers, []).status).toBe("no_match");
    expect(matchAnswer("hp banget", travelAnswers, []).status).toBe("no_match");
    expect(matchAnswer("ponsel", travelAnswers, []).candidates).toHaveLength(1);
    expect(matchAnswer("", travelAnswers, []).status).toBe("no_match");
  });

  it("reports already revealed answers and never returns them as confirmable", () => {
    const result = matchAnswer("hp", travelAnswers, ["a-hp"]);
    expect(result.status).toBe("already_revealed");
    expect(result.candidates).toEqual([]);
    expect(result.revealedCandidates[0]?.answerText).toBe("Handphone");
  });

  it("does not match punctuation-only input to an answer", () => {
    expect(matchAnswer("!!!", travelAnswers, []).status).toBe("no_match");
  });
});
