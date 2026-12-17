import { createGame, startGame } from "@/engine/game-engine";
import { saveNewGame } from "@/database/repositories/games-repository";
import { getQuestionsWithAnswersByIds } from "@/database/repositories/questions-repository";
import { AppError } from "@/lib/errors";
import { createId } from "@/lib/id";
import { getValidationMessage } from "@/lib/zod";
import type { AnswerSnapshot, RoundSnapshot, Team } from "@/types";
import {
  gameSetupSchema,
  type GameSetupInput,
  type GameSetupOutput,
} from "@/validations/game";
import { questionFormSchema } from "@/validations/question";

/**
 * Builds an immutable round snapshot for each selected question, in the order
 * chosen by the host. Changes to the Question Bank afterwards cannot affect it.
 */
export async function buildRoundSnapshots(
  questionIds: string[],
): Promise<RoundSnapshot[]> {
  const questions = await getQuestionsWithAnswersByIds(questionIds);
  const byId = new Map(questions.map((question) => [question.id, question]));

  return questionIds.map((questionId, index) => {
    const question = byId.get(questionId);
    if (!question) {
      throw new AppError(
        `Pertanyaan yang dipilih tidak ditemukan (urutan ke-${index + 1}).`,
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

    if (!question.categoryName) {
      throw new AppError(
        `Kategori untuk pertanyaan "${question.questionText}" tidak ditemukan.`,
        "CATEGORY_NOT_FOUND",
      );
    }

    const data = validation.data;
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
      roundId: createId("round"),
      roundNumber: index + 1,
      question: {
        id: question.id,
        questionText: data.questionText,
        categoryId: question.categoryId,
        categoryName: question.categoryName,
        surveyCount: question.surveyCount,
      },
      answers,
    };
  });
}

export interface StartedGame {
  gameId: string;
  teams: Team[];
  snapshots: RoundSnapshot[];
}

/**
 * Validates the setup form, snapshots the selected questions, and persists a
 * READY game plus all pending rounds in a single transaction.
 */
export async function createGameSession(input: GameSetupInput): Promise<StartedGame> {
  const data: GameSetupOutput = gameSetupSchema.parse(input);
  const snapshots = await buildRoundSnapshots(data.questionIds);
  const firstRound = snapshots[0];
  if (!firstRound) {
    throw new AppError("Pilih minimal satu pertanyaan untuk dimainkan.", "INVALID_QUESTION");
  }

  const gameId = createId("game");
  const created = createGame({
    gameId,
    teamAName: data.teamAName,
    teamBName: data.teamBName,
    totalRounds: data.totalRounds,
    firstRound,
  });
  if (!created.ok) {
    throw new AppError(created.error.message, created.error.code);
  }

  const ready = startGame(created.state);
  if (!ready.ok) {
    throw new AppError(ready.error.message, ready.error.code);
  }

  await saveNewGame(ready.state, snapshots);

  return {
    gameId,
    teams: ready.state.teams,
    snapshots,
  };
}
