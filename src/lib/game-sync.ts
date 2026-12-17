export type GameSyncRole = "judge" | "display";

export type GameSyncMessage =
  | {
      type: "WINDOW_HELLO";
      gameId: string;
      windowId: string;
      role: GameSyncRole;
    }
  | {
      type: "WINDOW_BYE";
      gameId: string;
      windowId: string;
      role: GameSyncRole;
    }
  | {
      type: "STATE_CHANGED";
      gameId: string;
      actionId: string;
      updatedAt: number;
    }
  | {
      type: "REQUEST_STATE";
      gameId: string;
      windowId: string;
    };

export interface RemoteWindow {
  windowId: string;
  role: GameSyncRole;
  lastSeenAt: number;
}

const CHANNEL_PREFIX = "family100-sync:";
const appliedActions = new Map<string, Set<string>>();

export function gameSyncChannelName(gameId: string): string {
  return `${CHANNEL_PREFIX}${gameId}`;
}

export function rememberAppliedAction(gameId: string, actionId: string): void {
  if (!actionId) return;
  const set = appliedActions.get(gameId) ?? new Set<string>();
  set.add(actionId);
  appliedActions.set(gameId, set);
}

export function shouldApplySyncAction(gameId: string, actionId: string): boolean {
  if (!actionId) return true;
  const set = appliedActions.get(gameId);
  if (set?.has(actionId)) return false;
  rememberAppliedAction(gameId, actionId);
  return true;
}

export function resetSyncActionLog(gameId?: string): void {
  if (gameId) appliedActions.delete(gameId);
  else appliedActions.clear();
}

function canUseBroadcastChannel(): boolean {
  return typeof window !== "undefined" && typeof BroadcastChannel === "function";
}

export function publishGameSync(message: GameSyncMessage): void {
  if (!canUseBroadcastChannel()) return;
  try {
    const channel = new BroadcastChannel(gameSyncChannelName(message.gameId));
    channel.postMessage(message);
    channel.close();
  } catch {
    // Sync is best-effort; IndexedDB remains the source of truth.
  }
}

export function publishStateChanged(
  gameId: string,
  actionId: string,
  updatedAt = Date.now(),
): void {
  rememberAppliedAction(gameId, actionId);
  publishGameSync({ type: "STATE_CHANGED", gameId, actionId, updatedAt });
}

export function subscribeGameSync(
  gameId: string,
  listener: (message: GameSyncMessage) => void,
): () => void {
  if (!canUseBroadcastChannel() || !gameId) return () => undefined;

  let channel: BroadcastChannel | null = null;
  try {
    channel = new BroadcastChannel(gameSyncChannelName(gameId));
  } catch {
    return () => undefined;
  }

  const handleMessage = (event: MessageEvent<GameSyncMessage>) => {
    const message = event.data;
    if (!message || message.gameId !== gameId) return;
    listener(message);
  };

  channel.addEventListener("message", handleMessage);
  return () => {
    channel?.removeEventListener("message", handleMessage);
    channel?.close();
  };
}

export function createWindowId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `win_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
