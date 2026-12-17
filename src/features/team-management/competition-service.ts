import {
  assignTeamQuestions,
  createCompetitionGame,
  startCompetition,
} from "@/engine/competition";
import { COMPETITION_ANSWERS_REQUIRED } from "@/engine/competition/game-rules";
import { saveCompetitionGame } from "@/database/repositories/games-repository";
import { getQuestionsWithAnswersByIds } from "@/database/repositories/questions-repository";
import { AppError } from "@/lib/errors";
import { createId } from "@/lib/id";
import { getValidationMessage } from "@/lib/zod";
import type {
  AnswerSnapshot,
  CompetitionGameState,
  CompetitionSetupValues,
  GameQuestion,
} from "@/types";
import {
  competitionSetupSchema,
  type CompetitionSetupInput,
} from "@/validations/competition";
import { questionFormSchema } from "@/validations/question";

export async function createCompetitionDraft(
  input: CompetitionSetupInput,
): Promise<{ gameId: string; state: CompetitionGameState }> {
  const data = competitionSetupSchema.parse(input);
  const gameId = createId("game");
  const teams = data.teams.map((team, teamIndex) => {
    const teamId = createId("team");
    return {
      id: teamId,
      teamName: team.teamName,
      teamOrder: teamIndex,
      members: team.members.map((memberName, memberIndex) => ({
        id: createId("member"),
        memberName,
        memberOrder: memberIndex,
      })),
    };
  });

  const created = createCompetitionGame({
    gameId,
    name: data.name,
    teams,
    allowDuplicateQuestions: data.allowDuplicateQuestions,
  });
  if (!created.ok) {
    throw new AppError(created.error.message, created.error.code);
  }

  // Attach expected questionsCount onto a side channel by storing placeholder
  // pending teamQuestions counts in meta via empty assignments later.
  await saveCompetitionGame(created.state);

  return { gameId, state: created.state };
}

export interface QuestionAssignmentInput {
  teamId: string;
  questionIds: string[];
}

export async function buildQuestionSnapshots(
  questionIds: string[],
): Promise<Array<{ questionSnapshot: GameQuestion; answerSnapshots: AnswerSnapshot[] }>> {
  const questions = await getQuestionsWithAnswersByIds(questionIds);
  const byId = new Map(questions.map((q) => [q.id, q]));

  return questionIds.map((questionId, index) => {
    const question = byId.get(questionId);
    if (!question) {
      throw new AppError(
        `Pertanyaan tidak ditemukan (urutan ke-${index + 1}).`,
        "QUESTION_NOT_FOUND",
      );
    }

    const validation = questionFormSchema.safeParse({
      questionText: question.questionText,
      categoryId: question.categoryId,
      surveyCount: question.surveyCount,
      answers: question.answers.map((answer) => ({
        answerText: answer.answerText,
        aliases: [...answer.aliases],
        points: answer.points,
      })),
    });

    if (!validation.success) {
      throw new AppError(
        `Pertanyaan "${question.questionText}" tidak valid: ${getValidationMessage(validation.error)}`,
        "INVALID_QUESTION",
      );
    }

    if (question.answers.length !== COMPETITION_ANSWERS_REQUIRED) {
      throw new AppError(
        `Pertanyaan "${question.questionText}" harus punya tepat ${COMPETITION_ANSWERS_REQUIRED} jawaban untuk mode kompetisi.`,
        "INVALID_QUESTION",
      );
    }

    if (!question.categoryName) {
      throw new AppError(
        `Kategori untuk pertanyaan "${question.questionText}" tidak ditemukan.`,
        "CATEGORY_NOT_FOUND",
      );
    }

    const answers: AnswerSnapshot[] = question.answers
      .slice()
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((answer) => ({
        id: answer.id,
        questionId: question.id,
        answerText: answer.answerText,
        aliases: [...answer.aliases],
        points: answer.points,
        displayOrder: answer.displayOrder,
      }));

    return {
      questionSnapshot: {
        id: question.id,
        questionText: validation.data.questionText,
        categoryId: question.categoryId,
        categoryName: question.categoryName,
        surveyCount: question.surveyCount,
      },
      answerSnapshots: answers,
    };
  });
}

export async function assignAndStartCompetition(
  state: CompetitionGameState,
  assignments: QuestionAssignmentInput[],
  expectedCounts: Record<string, number>,
): Promise<CompetitionGameState> {
  if (!state.allowDuplicateQuestions) {
    const allIds = assignments.flatMap((a) => a.questionIds);
    if (new Set(allIds).size !== allIds.length) {
      throw new AppError(
        "Pertanyaan tidak boleh terduplikasi. Aktifkan izin duplikasi jika memang diinginkan.",
        "INVALID_QUESTION",
      );
    }
  }

  for (const assignment of assignments) {
    const expected = expectedCounts[assignment.teamId] ?? 0;
    if (assignment.questionIds.length !== expected) {
      throw new AppError(
        `Tim harus mendapat tepat ${expected} pertanyaan.`,
        "INVALID_QUESTION",
      );
    }
  }

  const mapped = [];
  for (const assignment of assignments) {
    const snapshots = await buildQuestionSnapshots(assignment.questionIds);
    mapped.push({
      teamId: assignment.teamId,
      questions: snapshots.map((s) => ({
        questionSnapshot: s.questionSnapshot,
        answerSnapshots: s.answerSnapshots,
      })),
    });
  }

  const assigned = assignTeamQuestions(state, mapped);
  if (!assigned.ok) {
    throw new AppError(assigned.error.message, assigned.error.code);
  }

  const started = startCompetition(assigned.state);
  if (!started.ok) {
    throw new AppError(started.error.message, started.error.code);
  }

  return started.state;
}

export function defaultCompetitionSetup(): CompetitionSetupValues {
  return {
    name: "Family 100",
    allowDuplicateQuestions: false,
    teams: [
      {
        teamName: "Tim A",
        members: ["Anggota 1", "Anggota 2", "Anggota 3"],
        questionsCount: 2,
      },
      {
        teamName: "Tim B",
        members: ["Anggota 1", "Anggota 2", "Anggota 3"],
        questionsCount: 2,
      },
    ],
  };
}
