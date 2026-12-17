import {
  COMPETITION_ACTION_LABELS,
  GAME_ACTION_LABELS,
  type CompetitionActionType,
  type ClassicGameActionType,
  type GameActionMeta,
  type GameActionType,
} from "@/types";

export const UNDOABLE_ACTION_TYPES: readonly ClassicGameActionType[] = [
  "START_MAIN_PLAY",
  "CONFIRM_ANSWER",
  "MANUAL_OVERRIDE",
  "MARK_WRONG",
  "ADD_STRIKE",
  "START_STEAL",
  "SWITCH_TEAM",
  "AWARD_ROUND_POINTS",
  "NEXT_ROUND",
];

export const COMPETITION_UNDOABLE_ACTION_TYPES: readonly CompetitionActionType[] = [
  "SUBMIT_MEMBER_ANSWER",
  "EDIT_MEMBER_ANSWER",
  "ACCEPT_ANSWER",
  "REJECT_ANSWER",
  "MANUAL_OVERRIDE",
  "START_VALIDATION",
  "REVEAL_ANSWERS",
  "SAVE_QUESTION_SCORE",
  "NEXT_QUESTION",
  "NEXT_TEAM",
  "START_TIE_BREAKER",
  "SUBMIT_TIE_ANSWER",
  "ACCEPT_TIE_ANSWER",
  "REJECT_TIE_ANSWER",
  "OVERRIDE_TIE_ANSWER",
  "REVEAL_TIE_ANSWERS",
  "COMPLETE_TIE_BREAKER",
  "SELECT_QUALIFIED",
];

export function getActionLabel(actionType: GameActionType): string {
  if (actionType in GAME_ACTION_LABELS) {
    return GAME_ACTION_LABELS[actionType as ClassicGameActionType];
  }
  if (actionType in COMPETITION_ACTION_LABELS) {
    return COMPETITION_ACTION_LABELS[actionType as CompetitionActionType];
  }
  return "Aksi permainan";
}

export function toActionMeta(action: {
  id: string;
  actionType: GameActionType;
  createdAt: number;
}): GameActionMeta {
  return {
    id: action.id,
    actionType: action.actionType,
    createdAt: action.createdAt,
  };
}
