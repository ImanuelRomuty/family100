import type { AnswerSnapshot } from "@/types";

export interface MatchCandidate {
  answerId: string;
  answerText: string;
  points: number;
  displayOrder: number;
  matchedBy: "canonical" | "alias";
  matchedKey: string;
}

export type AnswerMatchStatus = "match" | "no_match" | "already_revealed";

export interface AnswerMatchResult {
  status: AnswerMatchStatus;
  normalizedInput: string;
  /** Unrevealed answers that match the input exactly after normalisation. */
  candidates: MatchCandidate[];
  /** Revealed answers matching the input. Used to explain duplicate input. */
  revealedCandidates: MatchCandidate[];
}

/**
 * C3 normalisation: trim, case-insensitive, collapse repeated whitespace and
 * simplify punctuation. No fuzzy matching is performed anywhere in the MVP.
 */
export function normalizeAnswerText(input: string): string {
  if (typeof input !== "string") return "";
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function collectCandidates(
  normalizedInput: string,
  answers: AnswerSnapshot[],
  revealedAnswerIds: ReadonlySet<string>,
): { candidates: MatchCandidate[]; revealedCandidates: MatchCandidate[] } {
  const candidates: MatchCandidate[] = [];
  const revealedCandidates: MatchCandidate[] = [];

  if (!normalizedInput) {
    return { candidates, revealedCandidates };
  }

  for (const answer of answers) {
    const canonicalKey = normalizeAnswerText(answer.answerText);
    const aliasKeys = (answer.aliases ?? []).map(normalizeAnswerText);
    const matchedBy: MatchCandidate["matchedBy"] | null =
      canonicalKey === normalizedInput
        ? "canonical"
        : aliasKeys.includes(normalizedInput)
          ? "alias"
          : null;

    if (!matchedBy) continue;

    const candidate: MatchCandidate = {
      answerId: answer.id,
      answerText: answer.answerText,
      points: answer.points,
      displayOrder: answer.displayOrder,
      matchedBy,
      matchedKey: normalizedInput,
    };

    if (revealedAnswerIds.has(answer.id)) {
      revealedCandidates.push(candidate);
    } else {
      candidates.push(candidate);
    }
  }

  candidates.sort((a, b) => a.displayOrder - b.displayOrder);
  revealedCandidates.sort((a, b) => a.displayOrder - b.displayOrder);

  return { candidates, revealedCandidates };
}

/**
 * Exact match against canonical answers and accepted aliases.
 * Already revealed answers are reported separately and never returned as
 * confirmable candidates, which prevents duplicate scoring.
 */
export function matchAnswer(
  input: string,
  answers: AnswerSnapshot[],
  revealedAnswerIds: readonly string[] = [],
): AnswerMatchResult {
  const normalizedInput = normalizeAnswerText(input);
  const revealedSet = new Set(revealedAnswerIds);
  const { candidates, revealedCandidates } = collectCandidates(
    normalizedInput,
    answers,
    revealedSet,
  );

  if (candidates.length > 0) {
    return {
      status: "match",
      normalizedInput,
      candidates,
      revealedCandidates,
    };
  }

  if (revealedCandidates.length > 0) {
    return {
      status: "already_revealed",
      normalizedInput,
      candidates: [],
      revealedCandidates,
    };
  }

  return {
    status: "no_match",
    normalizedInput,
    candidates: [],
    revealedCandidates: [],
  };
}

export function findAnswerById(
  answers: AnswerSnapshot[],
  answerId: string,
): AnswerSnapshot | undefined {
  return answers.find((answer) => answer.id === answerId);
}
