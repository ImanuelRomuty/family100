import { GAME_ACTION_LABELS, type GameActionMeta, type GameActionType } from "@/types";

export const UNDOABLE_ACTION_TYPES: readonly GameActionType[] = [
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

export function getActionLabel(actionType: GameActionType): string {
  return GAME_ACTION_LABELS[actionType] ?? "Aksi permainan";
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
