import { describe, expect, it } from "vitest";

import { getOfflineFallbackHref } from "@/lib/offline";

describe("offline route fallback", () => {
  const origin = window.location.origin;

  it("maps dynamic game and result URLs to cached static shells", () => {
    expect(getOfflineFallbackHref(new URL("/game/game_abc", origin))).toBe(
      "/game/judge/play?id=game_abc",
    );
    expect(getOfflineFallbackHref(new URL("/game/game_abc/judge", origin))).toBe(
      "/game/judge/play?id=game_abc",
    );
    expect(getOfflineFallbackHref(new URL("/game/game_abc/display", origin))).toBe(
      "/game/display/play?id=game_abc",
    );
    expect(getOfflineFallbackHref(new URL("/game/game_abc/setup", origin))).toBe(
      "/game/setup/play?id=game_abc",
    );
    expect(getOfflineFallbackHref(new URL("/game/game_abc/result", origin))).toBe(
      "/game/result/play?id=game_abc",
    );
    expect(getOfflineFallbackHref(new URL("/game/game_abc/leaderboard", origin))).toBe(
      "/game/judge/play?id=game_abc",
    );
    expect(getOfflineFallbackHref(new URL("/game/game_abc/tie-breaker", origin))).toBe(
      "/game/judge/play?id=game_abc",
    );
    expect(getOfflineFallbackHref(new URL("/game/result/game_abc", origin))).toBe(
      "/game/result/play?id=game_abc",
    );
  });

  it("leaves static pages, queries, hashes, and external URLs unchanged", () => {
    expect(getOfflineFallbackHref(new URL("/game/setup?rematch=game_abc", origin))).toBe(
      "/game/setup?rematch=game_abc",
    );
    expect(getOfflineFallbackHref(new URL("/game/play?id=game_abc", origin))).toBe(
      "/game/play?id=game_abc",
    );
    expect(getOfflineFallbackHref(new URL("/game/judge/play?id=game_abc", origin))).toBe(
      "/game/judge/play?id=game_abc",
    );
    expect(getOfflineFallbackHref(new URL("/game/display/play?id=game_abc", origin))).toBe(
      "/game/display/play?id=game_abc",
    );
    expect(getOfflineFallbackHref(new URL("/game/setup/play?id=game_abc", origin))).toBe(
      "/game/setup/play?id=game_abc",
    );
    expect(getOfflineFallbackHref(new URL("/game/result/play?id=game_abc", origin))).toBe(
      "/game/result/play?id=game_abc",
    );
    expect(getOfflineFallbackHref(new URL("/history?x=1#top", origin))).toBe("/history?x=1#top");
    expect(getOfflineFallbackHref(new URL("https://example.com/game/x"))).toBe(
      "https://example.com/game/x",
    );
  });

  it("encodes unusual game ids safely", () => {
    expect(getOfflineFallbackHref(new URL("/game/game%20a%26b", origin))).toBe(
      "/game/judge/play?id=game%20a%26b",
    );
  });
});
