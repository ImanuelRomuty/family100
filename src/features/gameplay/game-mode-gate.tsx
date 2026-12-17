"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";

import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { loadGameRecord } from "@/database/repositories/games-repository";
import { getErrorMessage } from "@/lib/errors";
import type { GameMode } from "@/types";

interface GameModeGateProps {
  gameId: string;
  classic: ReactNode;
  competition: ReactNode;
}

export function GameModeGate({ gameId, classic, competition }: GameModeGateProps) {
  const [mode, setMode] = useState<GameMode | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadGameRecord(gameId)
      .then((record) => {
        if (cancelled) return;
        if (!record) {
          setError("Permainan tidak ditemukan di perangkat ini.");
          setMode(null);
          return;
        }
        setMode(record.mode ?? "classic");
        setError(null);
      })
      .catch((cause) => {
        if (cancelled) return;
        setError(getErrorMessage(cause));
        setMode(null);
      });
    return () => {
      cancelled = true;
    };
  }, [gameId]);

  if (error) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-ink-950 px-4">
        <div className="surface w-full max-w-md p-7 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-gold-200" />
          <h1 className="mt-4 font-display text-xl font-semibold text-paper">Mode permainan tidak dapat dimuat</h1>
          <p className="mt-2 text-sm text-muted-foreground">{error}</p>
          <Button
            type="button"
            variant="gold"
            className="mt-6"
            onClick={() => {
              setError(null);
              setMode(null);
              void loadGameRecord(gameId)
                .then((record) => {
                  if (!record) {
                    setError("Permainan tidak ditemukan di perangkat ini.");
                    return;
                  }
                  setMode(record.mode ?? "classic");
                })
                .catch((cause) => setError(getErrorMessage(cause)));
            }}
          >
            Coba Lagi
          </Button>
        </div>
      </div>
    );
  }

  if (mode === null) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-ink-950 px-6">
        <div className="flex flex-col items-center gap-5 text-center">
          <Logo href={null} subtitle="Family 100" />
          <p className="text-sm text-muted-foreground">Memuat mode permainan...</p>
        </div>
      </div>
    );
  }

  return mode === "competition" ? competition : classic;
}