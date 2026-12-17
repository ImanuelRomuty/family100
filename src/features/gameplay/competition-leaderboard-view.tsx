"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Trophy } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { rankTeams } from "@/engine/competition";
import { gameJudgePath } from "@/lib/game-routes";
import { cn } from "@/lib/utils";
import { useCompetitionStore } from "@/stores/competition-store";

interface CompetitionLeaderboardViewProps {
  gameId: string;
}

export function CompetitionLeaderboardView({ gameId }: CompetitionLeaderboardViewProps) {
  const game = useCompetitionStore((state) => state.game);
  const loading = useCompetitionStore((state) => state.loading);
  const error = useCompetitionStore((state) => state.error);
  const hydrated = useCompetitionStore((state) => state.hydrated);
  const hydrateGame = useCompetitionStore((state) => state.hydrateGame);

  useEffect(() => {
    void hydrateGame(gameId, { role: "display" });
  }, [gameId, hydrateGame]);

  const current = game && game.gameId === gameId ? game : null;
  const ranked = current ? rankTeams(current.teams) : [];

  if (!hydrated || loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-ink-950 text-muted-foreground">
        Memuat papan peringkat...
      </div>
    );
  }

  if (!current) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-ink-950 px-6">
        <div className="surface max-w-md p-8 text-center">
          <p className="text-sm text-muted-foreground">
            {error ?? "Kompetisi tidak ditemukan."}
          </p>
          <Button type="button" variant="gold" className="mt-4" onClick={() => void hydrateGame(gameId)}>
            Muat Ulang
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-ink-950 px-4 py-8 sm:px-6" data-testid="competition-leaderboard">
      <div className="mx-auto w-full max-w-2xl">
        <LeaderboardHeader name={current.name} round={current.currentRoundNumber} />
        <ol className="mt-8 space-y-3">
          {ranked.map((team, index) => (
            <li
              key={team.id}
              className={cn(
                "surface flex items-center gap-4 px-5 py-4",
                index === 0 && ranked.length > 1 && "border-gold-200/40",
              )}
            >
              <span className="font-display text-2xl font-extrabold text-muted-foreground w-10 text-center">
                {index + 1}
              </span>
              {index === 0 ? <Trophy className="h-6 w-6 shrink-0 text-gold-200" /> : null}
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-bold text-paper truncate">{team.teamName}</p>
              </div>
              <p className="score-digit font-display text-2xl font-extrabold text-signal">
                {team.totalScore}
              </p>
            </li>
          ))}
        </ol>
        <div className="mt-8 flex justify-center">
          <Link href={gameJudgePath(gameId)} className={buttonVariants({ variant: "outline" })}>
            Kembali ke Panel Juri
          </Link>
        </div>
      </div>
    </div>
  );
}

function LeaderboardHeader({ name, round }: { name: string; round: number }) {
  return (
    <header className="text-center">
      <p className="eyebrow text-signal">Papan Peringkat</p>
      <h1 className="font-display text-3xl font-extrabold text-paper sm:text-4xl">{name}</h1>
      <p className="mt-2 text-sm text-muted-foreground">Babak {round}</p>
    </header>
  );
}