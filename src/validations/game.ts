import { z } from "zod";

import {
  MAX_ANSWERS,
  MAX_ROUNDS,
  MAX_TEAM_NAME_LENGTH,
  MIN_ANSWERS,
  MIN_ROUNDS,
  MIN_TEAM_NAME_LENGTH,
} from "@/engine/game-rules";
import {
  GAME_STATUSES,
  JUDGE_DECISION_KINDS,
  STEAL_STATUSES,
  type GameState,
  type JudgeDecisionKind,
  type RoundCompletionReason,
} from "@/types";

const teamNameSchema = z
  .string({ error: "Nama tim wajib diisi." })
  .trim()
  .min(MIN_TEAM_NAME_LENGTH, "Nama tim wajib diisi.")
  .max(MAX_TEAM_NAME_LENGTH, `Nama tim maksimal ${MAX_TEAM_NAME_LENGTH} karakter.`);

export const gameSetupSchema = z
  .object({
    teamAName: teamNameSchema,
    teamBName: teamNameSchema,
    totalRounds: z
      .number({ error: "Jumlah ronde harus berupa angka." })
      .int("Jumlah ronde harus bilangan bulat.")
      .min(MIN_ROUNDS, `Minimal ${MIN_ROUNDS} ronde.`)
      .max(MAX_ROUNDS, `Maksimal ${MAX_ROUNDS} ronde.`),
    questionIds: z
      .array(z.string().trim().min(1))
      .max(MAX_ROUNDS, `Maksimal ${MAX_ROUNDS} pertanyaan dipilih.`),
  })
  .superRefine((value, ctx) => {
    if (new Set(value.questionIds).size !== value.questionIds.length) {
      ctx.addIssue({
        code: "custom",
        path: ["questionIds"],
        message: "Pertanyaan yang sama tidak boleh dipilih lebih dari sekali.",
      });
    }

    if (value.questionIds.length !== value.totalRounds) {
      ctx.addIssue({
        code: "custom",
        path: ["questionIds"],
        message: `Pilih tepat ${value.totalRounds} pertanyaan untuk ${value.totalRounds} ronde.`,
      });
    }
  });

export type GameSetupInput = z.input<typeof gameSetupSchema>;
export type GameSetupOutput = z.output<typeof gameSetupSchema>;

const gameQuestionSchema = z.object({
  id: z.string().min(1),
  questionText: z.string().min(1),
  categoryId: z.string().min(1),
  categoryName: z.string(),
  surveyCount: z.number().int().min(0),
});

const answerSnapshotSchema = z.object({
  id: z.string().min(1),
  questionId: z.string().min(1),
  answerText: z.string().min(1),
  aliases: z.array(z.string()),
  points: z.number().int().positive(),
  displayOrder: z.number().int().nonnegative(),
});

export const roundSnapshotSchema = z.object({
  roundId: z.string().min(1),
  roundNumber: z.number().int().positive(),
  question: gameQuestionSchema,
  answers: z.array(answerSnapshotSchema).min(MIN_ANSWERS).max(MAX_ANSWERS),
});

const teamSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  score: z.number().int().min(0),
});

const faceOffAttemptSchema = z.object({
  id: z.string().min(1),
  teamId: z.string().min(1),
  input: z.string(),
  answerId: z.string().nullable(),
  answerText: z.string().nullable(),
  points: z.number().int().min(0),
  correct: z.boolean(),
  createdAt: z.number().int(),
});

const completionReasonSchema = z.enum([
  "all_answers_revealed",
  "steal_success",
  "steal_failed",
  "manual_faceoff_winner",
]) satisfies z.ZodType<RoundCompletionReason>;

const judgeDecisionSchema = z.object({
  id: z.string().min(1),
  roundId: z.string().min(1),
  kind: z.enum(JUDGE_DECISION_KINDS) satisfies z.ZodType<JudgeDecisionKind>,
  input: z.string(),
  answerId: z.string().nullable(),
  answerText: z.string().nullable(),
  points: z.number().int().min(0),
  teamId: z.string().nullable(),
  createdAt: z.number().int(),
});

export const gameStateSchema = z
  .object({
    gameId: z.string().min(1),
    gameStatus: z.enum(GAME_STATUSES),
    pausedFromState: z.enum(GAME_STATUSES).nullable(),
    totalRounds: z.number().int().min(1).max(MAX_ROUNDS),
    currentRound: z.number().int().min(1),
    currentRoundId: z.string().min(1),
    currentQuestion: gameQuestionSchema,
    answers: z.array(answerSnapshotSchema).min(MIN_ANSWERS).max(MAX_ANSWERS),
    teams: z.array(teamSchema).length(2),
    activeTeamId: z.string().nullable(),
    mainTeamId: z.string().nullable(),
    faceOffTeamId: z.string().nullable(),
    faceOffAnswers: z.array(faceOffAttemptSchema),
    roundPoints: z.number().int().min(0),
    strikes: z.number().int().min(0).max(3),
    revealedAnswerIds: z.array(z.string()),
    stealStatus: z.enum(STEAL_STATUSES),
    stealTeamId: z.string().nullable(),
    roundWinnerId: z.string().nullable(),
    roundAwarded: z.boolean(),
    roundCompletionReason: completionReasonSchema.nullable(),
    pendingAnswerInput: z.string(),
    judgeDecisions: z.array(judgeDecisionSchema).default([]),
  })
  .superRefine((state, ctx) => {
    if (state.currentRound > state.totalRounds) {
      ctx.addIssue({
        code: "custom",
        path: ["currentRound"],
        message: "Ronde aktif melebihi total ronde.",
      });
    }

    if (state.gameStatus === "PAUSED" && state.pausedFromState === null) {
      ctx.addIssue({
        code: "custom",
        path: ["pausedFromState"],
        message: "Game yang dijeda harus menyimpan state asal.",
      });
    }

    if (state.gameStatus !== "PAUSED" && state.pausedFromState !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["pausedFromState"],
        message: "State asal hanya boleh tersimpan saat game dijeda.",
      });
    }

    const teamIds = new Set(state.teams.map((team) => team.id));
    if (teamIds.size !== 2) {
      ctx.addIssue({
        code: "custom",
        path: ["teams"],
        message: "Game harus memiliki dua tim dengan id berbeda.",
      });
    }

    const answerIds = new Set(state.answers.map((answer) => answer.id));
    const revealed = new Set<string>();
    for (const answerId of state.revealedAnswerIds) {
      if (!answerIds.has(answerId)) {
        ctx.addIssue({
          code: "custom",
          path: ["revealedAnswerIds"],
          message: "Jawaban yang dibuka tidak ada di pertanyaan aktif.",
        });
      }
      if (revealed.has(answerId)) {
        ctx.addIssue({
          code: "custom",
          path: ["revealedAnswerIds"],
          message: "Jawaban yang sama tidak boleh dibuka dua kali.",
        });
      }
      revealed.add(answerId);
    }

    const expectedPoints = state.answers
      .filter((answer) => revealed.has(answer.id))
      .reduce((total, answer) => total + answer.points, 0);
    if (state.roundPoints !== expectedPoints) {
      ctx.addIssue({
        code: "custom",
        path: ["roundPoints"],
        message: "Round points tidak konsisten dengan jawaban yang sudah dibuka.",
      });
    }

    for (const field of ["activeTeamId", "mainTeamId", "faceOffTeamId", "stealTeamId", "roundWinnerId"] as const) {
      const value = state[field];
      if (value !== null && !teamIds.has(value)) {
        ctx.addIssue({
          code: "custom",
          path: [field],
          message: `${field} merujuk ke tim yang tidak dikenal.`,
        });
      }
    }
  });

export const gameRecordSchema = z.object({
  id: z.string().min(1),
  status: z.enum(GAME_STATUSES),
  pausedFromState: z.enum(GAME_STATUSES).nullable(),
  teamAName: z.string(),
  teamBName: z.string(),
  teamAScore: z.number().int().min(0),
  teamBScore: z.number().int().min(0),
  totalRounds: z.number().int().min(1),
  currentRound: z.number().int().min(1),
  createdAt: z.number().int(),
  updatedAt: z.number().int(),
  finishedAt: z.number().int().nullable(),
  state: gameStateSchema,
});

function withLegacyDefaults(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  const state = value as Record<string, unknown>;
  return {
    ...state,
    judgeDecisions: Array.isArray(state.judgeDecisions) ? state.judgeDecisions : [],
  };
}

export function parseGameState(value: unknown): GameState | null {
  const result = gameStateSchema.safeParse(withLegacyDefaults(value));
  return result.success ? result.data : null;
}
