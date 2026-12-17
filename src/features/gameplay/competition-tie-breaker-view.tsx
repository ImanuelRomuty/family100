"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { detectTopScoreTie, matchAnswer, suggestAnswerCandidates } from "@/engine/competition";
import { COMPETITION_ANSWERS_REQUIRED } from "@/engine/competition/game-rules";
import { buildQuestionSnapshots } from "@/features/team-management/competition-service";
import { useQuestionBank } from "@/hooks/use-bank-data";
import { gameJudgePath, gameTieBreakerPath } from "@/lib/game-routes";
import { cn } from "@/lib/utils";
import { useCompetitionStore } from "@/stores/competition-store";
import type {
  CompetitionGameState,
  CompetitionTeam,
  QuestionWithAnswers,
  TeamId,
  TieBreakerAnswerState,
  TieBreakerState,
  ValidationStatus,
} from "@/types";

const VALIDATION_LABELS: Record<ValidationStatus, string> = {
  PENDING: "Menunggu",
  ACCEPTED: "Diterima",
  REJECTED: "Ditolak",
  DUPLICATE: "Duplikat",
};

interface CompetitionTieBreakerViewProps {
  gameId: string;
}

export function CompetitionTieBreakerView({ gameId }: CompetitionTieBreakerViewProps) {
  const game = useCompetitionStore((state) => state.game);
  const busy = useCompetitionStore((state) => state.busy);
  const hydrateGame = useCompetitionStore((state) => state.hydrateGame);

  useEffect(() => {
    void hydrateGame(gameId, { role: "judge" });
  }, [gameId, hydrateGame]);

  const current = game && game.gameId === gameId ? game : null;

  return (
    <div className="min-h-dvh bg-ink-950 px-4 py-6 sm:px-6" data-testid="competition-tie-breaker">
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow text-signal">Babak Rebutan</p>
            <h1 className="font-display text-2xl font-bold text-paper">{current?.name ?? "Kompetisi"}</h1>
          </div>
          <Link href={gameJudgePath(gameId)} className="text-sm text-muted-foreground hover:text-paper">
            ← Panel Juri
          </Link>
        </div>
        {current ? (
          <CompetitionTieBreakerPanel game={current} busy={busy} />
        ) : (
          <p className="text-sm text-muted-foreground">Memuat kompetisi...</p>
        )}
      </div>
    </div>
  );
}

interface CompetitionTieBreakerPanelProps {
  game: CompetitionGameState;
  busy: boolean;
  compact?: boolean;
}

export function CompetitionTieBreakerPanel({ game, busy, compact = false }: CompetitionTieBreakerPanelProps) {
  const bank = useQuestionBank();
  const startTieBreaker = useCompetitionStore((state) => state.startTieBreaker);
  const submitTieAnswer = useCompetitionStore((state) => state.submitTieAnswer);
  const acceptTieAnswer = useCompetitionStore((state) => state.acceptTieAnswer);
  const rejectTieAnswer = useCompetitionStore((state) => state.rejectTieAnswer);
  const overrideTieAnswer = useCompetitionStore((state) => state.overrideTieAnswer);
  const revealTieAnswers = useCompetitionStore((state) => state.revealTieAnswers);
  const completeTieBreaker = useCompetitionStore((state) => state.completeTieBreaker);

  const tie = game.tieBreakers.find((item) => item.id === game.activeTieBreakerId);
  const tieDetect = detectTopScoreTie(game.teams);
  const eligibleQuestions = useMemo(
    () => (bank ?? []).filter((q) => q.answers.length === COMPETITION_ANSWERS_REQUIRED),
    [bank],
  );

  const [selectedTeams, setSelectedTeams] = useState<TeamId[]>(tieDetect.teamIds);
  const [questionId, setQuestionId] = useState<string>("");
  const [membersPerTeam, setMembersPerTeam] = useState(1);
  const [tieInput, setTieInput] = useState("");
  const [overrideByAnswer, setOverrideByAnswer] = useState<Record<string, string>>({});

  const tiedTeamKey = tieDetect.teamIds.join(",");
  useEffect(() => {
    if (tieDetect.isTie) {
      setSelectedTeams(tiedTeamKey.split(",").filter(Boolean));
    }
  }, [tieDetect.isTie, tiedTeamKey]);

  async function handleStartTieBreaker() {
    if (!questionId) {
      toast.error("Pilih pertanyaan rebutan.");
      return;
    }
    try {
      const [snapshot] = await buildQuestionSnapshots([questionId]);
      if (!snapshot) return;

      const memberIdsByTeam: Record<TeamId, string[]> = {};
      for (const teamId of selectedTeams) {
        const team = game.teams.find((item) => item.id === teamId);
        if (!team) continue;
        memberIdsByTeam[teamId] = team.members.slice(0, membersPerTeam).map((m) => m.id);
      }

      const result = await startTieBreaker({
        questionSnapshot: snapshot.questionSnapshot,
        answerSnapshots: snapshot.answerSnapshots,
        participatingTeamIds: selectedTeams,
        memberIdsByTeam,
      });
      if (!result.ok) {
        toast.error("Rebutan gagal dimulai", { description: result.error.message });
        return;
      }
      toast.success("Babak rebutan dimulai");
    } catch (error) {
      toast.error("Gagal menyiapkan pertanyaan", {
        description: error instanceof Error ? error.message : "Kesalahan tidak diketahui",
      });
    }
  }

  if (game.gameStatus === "ROUND_COMPLETE" && tieDetect.isTie && !tie) {
    return (
      <section className={cn("surface space-y-4 p-5", compact && "p-4")}>
        <p className="text-sm text-muted-foreground">
          Skor tertinggi seri ({tieDetect.topScore} poin). Atur babak rebutan atau buka halaman{" "}
          <Link href={gameTieBreakerPath(game.gameId)} className="text-signal underline">
            rebutan
          </Link>
          .
        </p>
        <TieBreakerSetupForm
          teams={game.teams}
          tiedTeamIds={tieDetect.teamIds}
          selectedTeams={selectedTeams}
          onToggleTeam={(teamId) => {
            setSelectedTeams((current) =>
              current.includes(teamId)
                ? current.filter((id) => id !== teamId)
                : [...current, teamId],
            );
          }}
          questionId={questionId}
          onQuestionId={setQuestionId}
          eligibleQuestions={eligibleQuestions}
          membersPerTeam={membersPerTeam}
          onMembersPerTeam={setMembersPerTeam}
          busy={busy}
          onStart={() => void handleStartTieBreaker()}
        />
      </section>
    );
  }

  if (game.gameStatus !== "TIE_BREAKER" || !tie) {
    return (
      <p className="text-sm text-muted-foreground">
        {game.gameStatus === "TIE_BREAKER"
          ? "Rebutan aktif tidak ditemukan."
          : "Tidak ada babak rebutan saat ini."}
      </p>
    );
  }

  const turn = currentTieTurn(game, tie);
  const turnLabel = turn ? memberLabel(game, turn.teamId, turn.memberId) : null;
  const allValidated = tie.answers.every((answer) => answer.validationStatus !== "PENDING");
  const claimedForTie = new Set(
    tie.answers
      .filter((a) => a.validationStatus === "ACCEPTED")
      .map((a) => a.matchedAnswerId)
      .filter(Boolean) as string[],
  );

  return (
    <section className="space-y-4">
      <div className="surface p-5">
        <p className="eyebrow text-signal">Pertanyaan Rebutan</p>
        <p className="mt-2 font-display text-lg font-semibold text-paper">
          {tie.questionSnapshot.questionText}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">Status: {tie.status}</p>
      </div>

      {tie.status === "collecting" ? (
        <div className="surface space-y-3 p-5">
          <p className="text-sm text-muted-foreground">
            {turnLabel ? `Giliran: ${turnLabel}` : "Semua jawaban rebutan sudah terkumpul."}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={tieInput}
              onChange={(event) => setTieInput(event.target.value)}
              placeholder="Jawaban anggota..."
              disabled={busy || !turnLabel}
              onKeyDown={(event) => {
                if (event.key === "Enter") void submitCurrentTieAnswer();
              }}
            />
            <Button
              type="button"
              variant="gold"
              disabled={busy || !turnLabel || !tieInput.trim()}
              onClick={() => void submitCurrentTieAnswer()}
            >
              Kirim Jawaban
            </Button>
          </div>
          <TieAnswerList game={game} answers={tie.answers} />
        </div>
      ) : null}

      {tie.status === "validating" || (tie.status === "completed" && tie.answers.length > 0) ? (
        <div className="space-y-3">
          {tie.answers.map((answer) => (
            <TieValidationCard
              key={answer.id}
              game={game}
              tie={tie}
              answer={answer}
              busy={busy}
              claimed={claimedForTie}
              overrideId={overrideByAnswer[answer.id] ?? ""}
              onOverrideId={(value) =>
                setOverrideByAnswer((current) => ({ ...current, [answer.id]: value }))
              }
              onAccept={(matchedId) => void runTieAction(() => acceptTieAnswer(answer.id, matchedId))}
              onReject={() => void runTieAction(() => rejectTieAnswer(answer.id))}
              onOverride={() => {
                const matchedId = overrideByAnswer[answer.id];
                if (!matchedId) return;
                void runTieAction(() => overrideTieAnswer(answer.id, matchedId));
              }}
              readOnly={tie.status !== "validating" || answer.validationStatus !== "PENDING"}
            />
          ))}
          {tie.status === "validating" && allValidated && !tie.answersRevealed ? (
            <Button
              type="button"
              variant="gold"
              disabled={busy}
              onClick={() => void runTieAction(() => revealTieAnswers())}
            >
              Buka Kunci Jawaban Rebutan
            </Button>
          ) : null}
          {tie.answersRevealed && tie.status !== "completed" ? (
            <Button
              type="button"
              variant="gold"
              disabled={busy}
              onClick={() => void runTieAction(() => completeTieBreaker())}
            >
              Selesaikan Rebutan
            </Button>
          ) : null}
        </div>
      ) : null}

      <CompetitionTieAnswerKey tie={tie} />
    </section>
  );

  async function submitCurrentTieAnswer() {
    const result = await submitTieAnswer(tieInput.trim());
    if (!result.ok) {
      toast.error("Jawaban gagal dikirim", { description: result.error.message });
      return;
    }
    setTieInput("");
  }

  async function runTieAction(action: () => Promise<{ ok: boolean; error?: { message: string } }>) {
    const result = await action();
    if (!result.ok) {
      toast.error("Aksi gagal", { description: result.error?.message });
    }
  }
}

function TieBreakerSetupForm({
  teams,
  tiedTeamIds,
  selectedTeams,
  onToggleTeam,
  questionId,
  onQuestionId,
  eligibleQuestions,
  membersPerTeam,
  onMembersPerTeam,
  busy,
  onStart,
}: {
  teams: CompetitionTeam[];
  tiedTeamIds: TeamId[];
  selectedTeams: TeamId[];
  onToggleTeam: (teamId: TeamId) => void;
  questionId: string;
  onQuestionId: (id: string) => void;
  eligibleQuestions: QuestionWithAnswers[];
  membersPerTeam: number;
  onMembersPerTeam: (n: number) => void;
  busy: boolean;
  onStart: () => void;
}) {
  const tiedTeams = teams.filter((team) => tiedTeamIds.includes(team.id));
  const maxMembers = Math.min(
    ...tiedTeams.map((team) => team.members.length),
    COMPETITION_ANSWERS_REQUIRED,
  );

  return (
    <div className="space-y-4">
      <div>
        <Label className="text-paper">Tim peserta rebutan</Label>
        <ul className="mt-2 space-y-2">
          {tiedTeams.map((team) => (
            <li key={team.id}>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-paper">
                <input
                  type="checkbox"
                  checked={selectedTeams.includes(team.id)}
                  onChange={() => onToggleTeam(team.id)}
                />
                {team.teamName}
              </label>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <Label htmlFor="tb-question">Pertanyaan (10 jawaban)</Label>
        <Select value={questionId} onValueChange={onQuestionId}>
          <SelectTrigger id="tb-question" className="mt-2">
            <SelectValue placeholder="Pilih dari bank soal" />
          </SelectTrigger>
          <SelectContent>
            {eligibleQuestions.map((question) => (
              <SelectItem key={question.id} value={question.id}>
                {question.questionText.slice(0, 80)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label htmlFor="tb-members">Jumlah anggota per tim</Label>
        <Input
          id="tb-members"
          type="number"
          min={1}
          max={maxMembers || 1}
          value={membersPerTeam}
          onChange={(event) => onMembersPerTeam(Number(event.target.value) || 1)}
          className="mt-2 max-w-[120px]"
        />
      </div>
      <Button
        type="button"
        variant="gold"
        disabled={busy || selectedTeams.length < 2 || !questionId}
        onClick={onStart}
        data-testid="start-tie-breaker"
      >
        Mulai Babak Rebutan
      </Button>
    </div>
  );
}

function TieValidationCard({
  game,
  tie,
  answer,
  busy,
  claimed,
  overrideId,
  onOverrideId,
  onAccept,
  onReject,
  onOverride,
  readOnly,
}: {
  game: CompetitionGameState;
  tie: TieBreakerState;
  answer: TieBreakerAnswerState;
  busy: boolean;
  claimed: Set<string>;
  overrideId: string;
  onOverrideId: (value: string) => void;
  onAccept: (matchedId: string) => void;
  onReject: () => void;
  onOverride: () => void;
  readOnly: boolean;
}) {
  const match = matchAnswer(answer.submittedAnswer, tie.answerSnapshots, [...claimed]);
  const suggestions =
    match.status === "match"
      ? match.candidates
      : suggestAnswerCandidates(answer.submittedAnswer, tie.answerSnapshots, claimed);

  return (
    <article className="surface space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs text-muted-foreground">{memberLabel(game, answer.teamId, answer.memberId)}</p>
          <p className="font-display font-semibold text-paper">&ldquo;{answer.submittedAnswer}&rdquo;</p>
        </div>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {VALIDATION_LABELS[answer.validationStatus]}
        </span>
      </div>
      {!readOnly ? (
        <>
          {suggestions.length > 0 ? (
            <ul className="space-y-2">
              {suggestions.map((candidate) => (
                <li key={candidate.answerId} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2">
                  <span className="text-sm text-paper">
                    {candidate.answerText} ({candidate.points} poin)
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => onAccept(candidate.answerId)}
                  >
                    Terima
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">Tidak ada kandidat cocok otomatis.</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={onReject}>
              Tolak
            </Button>
            <Select value={overrideId} onValueChange={onOverrideId}>
              <SelectTrigger className="h-9 w-[200px]">
                <SelectValue placeholder="Override manual" />
              </SelectTrigger>
              <SelectContent>
                {tie.answerSnapshots.map((snapshot) => (
                  <SelectItem key={snapshot.id} value={snapshot.id}>
                    {snapshot.displayOrder}. {snapshot.answerText}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="button" size="sm" variant="gold" disabled={busy || !overrideId} onClick={onOverride}>
              Terapkan Override
            </Button>
          </div>
        </>
      ) : answer.matchedAnswerText ? (
        <p className="text-sm text-signal">Cocok: {answer.matchedAnswerText} (+{answer.awardedPoints})</p>
      ) : null}
    </article>
  );
}

function TieAnswerList({
  game,
  answers,
}: {
  game: CompetitionGameState;
  answers: TieBreakerAnswerState[];
}) {
  if (answers.length === 0) return null;
  return (
    <ul className="space-y-1 text-sm text-muted-foreground">
      {answers.map((answer) => (
        <li key={answer.id}>
          {memberLabel(game, answer.teamId, answer.memberId)}: {answer.submittedAnswer}
        </li>
      ))}
    </ul>
  );
}

function CompetitionTieAnswerKey({ tie }: { tie: TieBreakerState }) {
  return (
    <section className="surface p-4" aria-label="Kunci jawaban rebutan">
      <p className="eyebrow">Kunci Jawaban (privat juri)</p>
      <ol className="mt-3 space-y-2">
        {tie.answerSnapshots
          .slice()
          .sort((a, b) => a.displayOrder - b.displayOrder)
          .map((answer, index) => (
            <li key={answer.id} className="rounded-md border border-border bg-ink-950 px-3 py-2 text-sm">
              <p className="font-semibold text-paper">
                {index + 1}. {answer.answerText}
              </p>
              <p className="text-xs text-muted-foreground">
                {answer.aliases.length > 0 ? `Alias: ${answer.aliases.join(", ")}` : "Tanpa alias"}
              </p>
            </li>
          ))}
      </ol>
    </section>
  );
}

function buildTieTurnOrder(game: CompetitionGameState, tie: TieBreakerState) {
  const teamIds = tie.participatingTeams.map((team) => team.teamId);
  const memberIdsByTeam = Object.fromEntries(
    tie.participatingTeams.map((team) => [team.teamId, team.memberIds]),
  ) as Record<TeamId, string[]>;
  const teams = [...game.teams]
    .filter((team) => teamIds.includes(team.id))
    .sort((a, b) => a.teamOrder - b.teamOrder);
  const maxRounds = Math.max(...teams.map((team) => memberIdsByTeam[team.id]?.length ?? 0), 0);
  const turns: Array<{ teamId: TeamId; memberId: string }> = [];
  for (let round = 0; round < maxRounds; round += 1) {
    for (const team of teams) {
      const memberId = memberIdsByTeam[team.id]?.[round];
      if (memberId) turns.push({ teamId: team.id, memberId });
    }
  }
  return turns;
}

function currentTieTurn(game: CompetitionGameState, tie: TieBreakerState) {
  const order = buildTieTurnOrder(game, tie);
  return order[tie.currentTurnIndex];
}

function memberLabel(game: CompetitionGameState, teamId: TeamId, memberId: string) {
  const team = game.teams.find((item) => item.id === teamId);
  const member = team?.members.find((item) => item.id === memberId);
  return member ? `${team?.teamName} · ${member.memberName}` : "—";
}