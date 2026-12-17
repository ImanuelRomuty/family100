import { afterEach, describe, expect, it } from "vitest";

import {
  rememberAppliedAction,
  resetSyncActionLog,
  shouldApplySyncAction,
} from "@/lib/game-sync";

afterEach(() => {
  resetSyncActionLog();
});

describe("game sync duplicate protection", () => {
  it("applies an action id only once per game", () => {
    expect(shouldApplySyncAction("game-1", "act-1")).toBe(true);
    expect(shouldApplySyncAction("game-1", "act-1")).toBe(false);
    expect(shouldApplySyncAction("game-1", "act-2")).toBe(true);
    expect(shouldApplySyncAction("game-2", "act-1")).toBe(true);
  });

  it("remembers actions that were already applied locally", () => {
    rememberAppliedAction("game-1", "act-local");
    expect(shouldApplySyncAction("game-1", "act-local")).toBe(false);
  });
});
