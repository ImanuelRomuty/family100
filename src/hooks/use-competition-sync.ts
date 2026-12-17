"use client";

import { useEffect, useRef, useState } from "react";

import {
  createWindowId,
  publishGameSync,
  subscribeGameSync,
  type GameSyncRole,
  type RemoteWindow,
} from "@/lib/game-sync";
import { useCompetitionStore } from "@/stores/competition-store";

const PRESENCE_TTL_MS = 8000;
const PRESENCE_HEARTBEAT_MS = 2500;

export function useCompetitionSync(gameId: string, role: GameSyncRole): {
  remoteWindows: RemoteWindow[];
  displayConnected: boolean;
  judgeConnected: boolean;
} {
  const refreshGame = useCompetitionStore((state) => state.refreshGame);
  const windowIdRef = useRef<string>(createWindowId());
  const [remoteWindows, setRemoteWindows] = useState<RemoteWindow[]>([]);

  useEffect(() => {
    if (!gameId) return;
    const windowId = windowIdRef.current;

    const announce = () => {
      publishGameSync({ type: "WINDOW_HELLO", gameId, windowId, role });
    };

    const upsert = (next: RemoteWindow) => {
      setRemoteWindows((current) => {
        const others = current.filter((item) => item.windowId !== next.windowId);
        return [...others, next];
      });
    };

    const unsubscribe = subscribeGameSync(gameId, (message) => {
      if (message.type === "WINDOW_HELLO" && message.windowId !== windowId) {
        upsert({
          windowId: message.windowId,
          role: message.role,
          lastSeenAt: Date.now(),
        });
        if (message.role !== role) announce();
        return;
      }

      if (message.type === "WINDOW_BYE" && message.windowId !== windowId) {
        setRemoteWindows((current) =>
          current.filter((item) => item.windowId !== message.windowId),
        );
        return;
      }

      if (message.type === "REQUEST_STATE") {
        announce();
        return;
      }

      if (message.type === "STATE_CHANGED") {
        void refreshGame(message.actionId);
      }
    });

    announce();
    publishGameSync({ type: "REQUEST_STATE", gameId, windowId });

    const heartbeat = window.setInterval(() => {
      announce();
      const cutoff = Date.now() - PRESENCE_TTL_MS;
      setRemoteWindows((current) => current.filter((item) => item.lastSeenAt >= cutoff));
    }, PRESENCE_HEARTBEAT_MS);

    const recover = () => {
      void refreshGame();
      announce();
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") recover();
    };

    window.addEventListener("focus", recover);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(heartbeat);
      window.removeEventListener("focus", recover);
      document.removeEventListener("visibilitychange", handleVisibility);
      publishGameSync({ type: "WINDOW_BYE", gameId, windowId, role });
      unsubscribe();
    };
  }, [gameId, refreshGame, role]);

  return {
    remoteWindows,
    displayConnected: remoteWindows.some((item) => item.role === "display"),
    judgeConnected: remoteWindows.some((item) => item.role === "judge"),
  };
}
