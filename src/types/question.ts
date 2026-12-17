export type CategoryId = string;
export type QuestionId = string;
export type AnswerId = string;

export interface Category {
  id: CategoryId;
  name: string;
  description: string;
  createdAt: number;
  updatedAt: number;
}

export interface Answer {
  id: AnswerId;
  questionId: QuestionId;
  answerText: string;
  aliases: string[];
  points: number;
  displayOrder: number;
}

export interface Question {
  id: QuestionId;
  categoryId: CategoryId;
  questionText: string;
  surveyCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface QuestionWithAnswers extends Question {
  answers: Answer[];
  categoryName?: string;
}

export interface AnswerDraft {
  id?: AnswerId;
  answerText: string;
  aliases: string[];
  points: number;
}

export interface QuestionDraft {
  id?: QuestionId;
  questionText: string;
  categoryId: CategoryId;
  surveyCount: number;
  answers: AnswerDraft[];
}

/** Shape of the JSON file produced by "Export Questions". */
export interface QuestionBankExport {
  version: 1;
  exportedAt: string;
  categories: Array<Pick<Category, "name" | "description">>;
  questions: Array<{
    questionText: string;
    surveyCount: number;
    categoryName: string;
    answers: Array<{
      answerText: string;
      aliases: string[];
      points: number;
      displayOrder: number;
    }>;
  }>;
}

export interface ImportSummary {
  categoriesCreated: number;
  categoriesReused: number;
  questionsImported: number;
  skipped: Array<{ index: number; reason: string }>;
}
