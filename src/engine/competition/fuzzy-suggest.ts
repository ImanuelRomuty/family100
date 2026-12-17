import {
  normalizeAnswerText,
  type MatchCandidate,
} from "@/engine/answer-matcher";
import type { AnswerSnapshot } from "@/types";

export interface FuzzyMatchCandidate extends MatchCandidate {
  confidence: number;
}

function levenshteinAtMost(a: string, b: string, maxDistance: number): boolean {
  if (Math.abs(a.length - b.length) > maxDistance) return false;
  if (a === b) return true;
  if (maxDistance === 0) return false;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min((prev[j] ?? 0) + 1, (curr[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost);
      rowMin = Math.min(rowMin, curr[j]!);
    }
    if (rowMin > maxDistance) return false;
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j]!;
  }

  return prev[b.length]! <= maxDistance;
}

function scoreFuzzyMatch(normalizedInput: string, answerKey: string): number {
  if (!normalizedInput || !answerKey) return 0;
  if (normalizedInput === answerKey) return 1;
  if (answerKey.startsWith(normalizedInput) || normalizedInput.startsWith(answerKey)) {
    return 0.85;
  }
  if (answerKey.includes(normalizedInput) || normalizedInput.includes(answerKey)) {
    return 0.7;
  }
  const maxLen = Math.max(normalizedInput.length, answerKey.length);
  if (maxLen <= 12 && levenshteinAtMost(normalizedInput, answerKey, 2)) {
    return 0.55;
  }
  return 0;
}

/**
 * Suggests judge-facing candidates only — never auto-accepts answers.
 */
export function suggestAnswerCandidates(
  input: string,
  answers: AnswerSnapshot[],
  claimedAnswerIds: ReadonlySet<string>,
  limit = 5,
): FuzzyMatchCandidate[] {
  const normalizedInput = normalizeAnswerText(input);
  if (!normalizedInput) return [];

  const scored: FuzzyMatchCandidate[] = [];

  for (const answer of answers) {
    if (claimedAnswerIds.has(answer.id)) continue;

    const keys: Array<{ key: string; matchedBy: MatchCandidate["matchedBy"] }> = [
      { key: normalizeAnswerText(answer.answerText), matchedBy: "canonical" },
      ...(answer.aliases ?? []).map((alias) => ({
        key: normalizeAnswerText(alias),
        matchedBy: "alias" as const,
      })),
    ];

    let best = 0;
    let bestBy: MatchCandidate["matchedBy"] = "canonical";
    let matchedKey = "";

    for (const item of keys) {
      if (!item.key) continue;
      const confidence = scoreFuzzyMatch(normalizedInput, item.key);
      if (confidence > best) {
        best = confidence;
        bestBy = item.matchedBy;
        matchedKey = item.key;
      }
    }

    if (best > 0) {
      scored.push({
        answerId: answer.id,
        answerText: answer.answerText,
        points: answer.points,
        displayOrder: answer.displayOrder,
        matchedBy: bestBy,
        matchedKey,
        confidence: best,
      });
    }
  }

  scored.sort((a, b) => b.confidence - a.confidence || a.displayOrder - b.displayOrder);
  return scored.slice(0, limit);
}