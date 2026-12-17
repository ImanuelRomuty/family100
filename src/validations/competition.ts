import { z } from "zod";

import {
  COMPETITION_ANSWERS_REQUIRED,
  MAX_MEMBERS,
  MAX_QUESTIONS_PER_TEAM,
  MAX_TEAMS,
  MIN_MEMBERS,
  MIN_QUESTIONS_PER_TEAM,
  MIN_TEAMS,
} from "@/engine/competition/game-rules";
import {
  COMPETITION_STATUSES,
  TEAM_QUESTION_STATUSES,
  TIE_BREAKER_STATUSES,
  VALIDATION_STATUSES,
  type CompetitionGameState,
} from "@/types";

const teamNameSchema = z
  .string({ error: "Nama tim wajib diisi." })
  .trim()
  .min(1, "Nama tim wajib diisi.")
  .max(40, "Nama tim maksimal 40 karakter.");

const memberNameSchema = z
  .string({ error: "Nama anggota wajib diisi." })
  .trim()
  .min(1, "Nama anggota wajib diisi.")
  .max(40, "Nama anggota maksimal 40 karakter.");

export const competitionSetupTeamSchema = z
  .object({
    teamName: teamNameSchema,
    members: z
      .array(memberNameSchema)
      .min(MIN_MEMBERS, `Minimal ${MIN_MEMBERS} anggota per tim.`)
      .max(MAX_MEMBERS, `Maksimal ${MAX_MEMBERS} anggota per tim.`),
    questionsCount: z
      .number({ error: "Jumlah pertanyaan harus angka." })
      .int()
      .min(MIN_QUESTIONS_PER_TEAM, `Minimal ${MIN_QUESTIONS_PER_TEAM} pertanyaan.`)
      .max(MAX_QUESTIONS_PER_TEAM, `Maksimal ${MAX_QUESTIONS_PER_TEAM} pertanyaan.`),
  })
  .superRefine((team, ctx) => {
    const normalized = team.members.map((m) => m.toLocaleLowerCase("id-ID"));
    if (new Set(normalized).size !== normalized.length) {
      ctx.addIssue({
        code: "custom",
        path: ["members"],
        message: "Nama anggota dalam satu tim tidak boleh sama.",
      });
    }
  });

export const competitionSetupSchema = z
  .object({
    name: z
      .string({ error: "Nama acara wajib diisi." })
      .trim()
      .min(1, "Nama acara wajib diisi.")
      .max(80, "Nama acara maksimal 80 karakter."),
    teams: z
      .array(competitionSetupTeamSchema)
      .min(MIN_TEAMS, `Minimal ${MIN_TEAMS} tim.`)
      .max(MAX_TEAMS, `Maksimal ${MAX_TEAMS} tim.`),
    allowDuplicateQuestions: z.boolean().default(false),
  })
  .superRefine((value, ctx) => {
    const names = value.teams.map((t) => t.teamName.toLocaleLowerCase("id-ID"));
    if (new Set(names).size !== names.length) {
      ctx.addIssue({
        code: "custom",
        path: ["teams"],
        message: "Nama tim tidak boleh sama.",
      });
    }
  });

export type CompetitionSetupInput = z.input<typeof competitionSetupSchema>;
export type CompetitionSetupOutput = z.output<typeof competitionSetupSchema>;

const gameQuestionSchema = z.object({
  id: z.string().min(1),
  questionText: z.string().min(1),
  categoryId: z.string(),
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

export const competitionAssignmentQuestionSchema = z.object({
  questionId: z.string().min(1),
  questionSnapshot: gameQuestionSchema,
  answerSnapshots: z
    .array(answerSnapshotSchema)
    .length(
      COMPETITION_ANSWERS_REQUIRED,
      `Setiap pertanyaan kompetisi harus punya tepat ${COMPETITION_ANSWERS_REQUIRED} jawaban.`,
    ),
});

const memberSchema = z.object({
  id: z.string().min(1),
  teamId: z.string().min(1),
  memberName: z.string().min(1),
  memberOrder: z.number().int().nonnegative(),
});

const teamSchema = z.object({
  id: z.string().min(1),
  gameId: z.string().min(1),
  teamName: z.string().min(1),
  teamOrder: z.number().int().nonnegative(),
  totalScore: z.number().int().min(0),
  members: z.array(memberSchema).min(1),
});

const teamQuestionSchema = z.object({
  id: z.string().min(1),
  gameRoundId: z.string().min(1),
  teamId: z.string().min(1),
  questionSnapshot: gameQuestionSchema,
  answerSnapshots: z.array(answerSnapshotSchema),
  questionOrder: z.number().int().nonnegative(),
  status: z.enum(TEAM_QUESTION_STATUSES),
  totalPoints: z.number().int().min(0),
  scoreSavedAt: z.number().nullable(),
  answersRevealed: z.boolean(),
});

const memberAnswerSchema = z.object({
  id: z.string().min(1),
  teamQuestionId: z.string().min(1),
  memberId: z.string().min(1),
  submittedAnswer: z.string(),
  matchedAnswerId: z.string().nullable(),
  matchedAnswerText: z.string().nullable(),
  awardedPoints: z.number().int().min(0),
  validationStatus: z.enum(VALIDATION_STATUSES),
  answerOrder: z.number().int().nonnegative(),
  submittedAt: z.number().int(),
  validatedAt: z.number().nullable(),
});

const tieParticipantSchema = z.object({
  teamId: z.string().min(1),
  memberIds: z.array(z.string().min(1)),
});

const tieAnswerSchema = z.object({
  id: z.string().min(1),
  tieBreakerId: z.string().min(1),
  teamId: z.string().min(1),
  memberId: z.string().min(1),
  submittedAnswer: z.string(),
  matchedAnswerId: z.string().nullable(),
  matchedAnswerText: z.string().nullable(),
  awardedPoints: z.number().int().min(0),
  validationStatus: z.enum(VALIDATION_STATUSES),
  answerOrder: z.number().int().nonnegative(),
  submittedAt: z.number().int(),
  validatedAt: z.number().nullable(),
});

const tieBreakerSchema = z.object({
  id: z.string().min(1),
  gameRoundId: z.string().min(1),
  attemptNumber: z.number().int().positive(),
  questionSnapshot: gameQuestionSchema,
  answerSnapshots: z.array(answerSnapshotSchema),
  participatingTeams: z.array(tieParticipantSchema).min(2),
  answers: z.array(tieAnswerSchema),
  answersRevealed: z.boolean(),
  teamScores: z.record(z.string(), z.number()),
  winnerTeamId: z.string().nullable(),
  status: z.enum(TIE_BREAKER_STATUSES),
  currentTurnIndex: z.number().int().nonnegative(),
});

export const competitionGameStateSchema = z.object({
  mode: z.literal("competition"),
  gameId: z.string().min(1),
  name: z.string().min(1),
  gameStatus: z.enum(COMPETITION_STATUSES),
  pausedFromState: z.enum(COMPETITION_STATUSES).nullable(),
  currentRoundId: z.string().min(1),
  currentRoundNumber: z.number().int().positive(),
  allowDuplicateQuestions: z.boolean(),
  teams: z.array(teamSchema).min(MIN_TEAMS),
  teamQuestions: z.array(teamQuestionSchema),
  memberAnswers: z.array(memberAnswerSchema),
  activeTeamQuestionId: z.string().nullable(),
  activeMemberId: z.string().nullable(),
  pendingAnswerInput: z.string(),
  tieBreakers: z.array(tieBreakerSchema),
  activeTieBreakerId: z.string().nullable(),
  qualifiedTeamIds: z.array(z.string()),
  createdAt: z.number().int(),
  updatedAt: z.number().int(),
});

export function parseCompetitionGameState(raw: unknown): CompetitionGameState | null {
  const result = competitionGameStateSchema.safeParse(raw);
  if (!result.success) return null;
  return result.data;
}
