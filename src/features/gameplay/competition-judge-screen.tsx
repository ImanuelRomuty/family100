"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, Monitor, Pause, Play, RotateCcw, Undo2 } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Logo } from "@/components/shared/logo";
import { SoundToggle } from "@/components/shared/sound-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  detectTopScoreTie,
  getClaimedAnswerIdsForTeamQuestion,
  matchAnswer,
  rankTeams,
  suggestAnswerCandidates,
} from "@/engine/competition";
import { canPauseCompetition } from "@/engine/competition/state-machine";
import { CompetitionTieBreakerPanel } from "@/features/gameplay/competition-tie-breaker-view";
import { useQuestionBank } from "@/hooks/use-bank-data";
import { useCompetitionSync } from "@/hooks/use-competition-sync";
import { COMPETITION_STATUS_LABELS, getStatusLabel } from "@/lib/game-labels";
import { gameDisplayPath, gameJudgePath, gameTieBreakerPath, offlineDisplayPath } from "@/lib/game-routes";
import { cacheCurrentRouteForOffline, isOffline } from "@/lib/offline";
import { cn } from "@/lib/utils";
import { useCompetitionStore } from "@/stores/competition-store";
import type {
  CompetitionGameState,
  CompetitionTeam,
  MemberAnswerState,
  TeamId,
  TeamQuestionState,
  ValidationStatus,
} from "@/types";

const VALIDATION_LABELS: Record<ValidationStatus, string> = {
  PENDING: "Menunggu",
  ACCEPTED: "Diterima",
  REJECTED: "Ditolak",
  DUPLICATE: "Duplikat",
};

interface CompetitionJudgeScreenProps {
  gameId: string;
}

export function CompetitionJudgeScreen({ gameId }: CompetitionJudgeScreenProps) {
  const game = useCompetitionStore((state) => state.game);
  const busy = useCompetitionStore((state) => state.busy);
  const error = useCompetitionStore((state) => state.error);
  const actionHistory = useCompetitionStore((state) => state.actionHistory);
  const hydrateGame = useCompetitionStore((state) => state.hydrateGame);
  const submitMemberAnswer = useCompetitionStore((state) => state.submitMemberAnswer);
  const startValidation = useCompetitionStore((state) => state.startValidation);
  const acceptAnswer = useCompetitionStore((state) => state.acceptAnswer);
  const rejectAnswer = useCompetitionStore((state) => state.rejectAnswer);
  const manualOverride = useCompetitionStore((state) => state.manualOverride);
  const revealAnswers = useCompetitionStore((state) => state.revealAnswers);
  const saveQuestionScore = useCompetitionStore((state) => state.saveQuestionScore);
  const advanceAfterScore = useCompetitionStore((state) => state.advanceAfterScore);
  const selectQualifiedTeams = useCompetitionStore((state) => state.selectQualifiedTeams);
  const createNextRound = useCompetitionStore((state) => state.createNextRound);
  const finishGame = useCompetitionStore((state) => state.finishGame);
  const pauseGame = useCompetitionStore((state) => state.pauseGame);
  const resumeGame = useCompetitionStore((state) => state.resumeGame);
  const undoLastAction = useCompetitionStore((state) => state.undoLastAction);

  const { displayConnected } = useCompetitionSync(gameId, "judge");

  const [answerInput, setAnswerInput] = useState("");
  const [confirmSaveScore, setConfirmSaveScore] = useState(false);
  const [overrideByMember, setOverrideByMember] = useState<Record<string, string>>({});
  const [qualifiedSelection, setQualifiedSelection] = useState<TeamId[]>([]);

  const current = game && game.gameId === gameId ? game : null;

  useEffect(() => {
    void hydrateGame(gameId, { role: "judge" });
  }, [gameId, hydrateGame]);

  useEffect(() => {
    if (!current) return;
    void cacheCurrentRouteForOffline(gameJudgePath(gameId));
  }, [current, gameId]);

  const activeQuestion = current
    ? current.teamQuestions.find((q) => q.id === current.activeTeamQuestionId)
    : undefined;
  const activeTeam = activeQuestion
    ? current?.teams.find((t) => t.id === activeQuestion.teamId)
    : undefined;
  const activeMember = activeTeam?.members.find((m) => m.id === current?.activeMemberId);

  const questionAnswers = useMemo(() => {
    if (!current?.activeTeamQuestionId) return [];
    return current.memberAnswers
      .filter((a) => a.teamQuestionId === current.activeTeamQuestionId)
      .sort((a, b) => a.answerOrder - b.answerOrder);
  }, [current]);

  const allMembersAnswered =
    activeTeam &&
    activeQuestion &&
    activeTeam.members.every((member) => questionAnswers.some((a) => a.memberId === member.id));

  const allMembersValidated =
    activeTeam &&
    activeTeam.members.every((member) => {
      const answer = questionAnswers.find((a) => a.memberId === member.id);
      return answer && answer.validationStatus !== "PENDING";
    });

  const rankedTeams = current ? rankTeams(current.teams) : [];
  const topTie = current ? detectTopScoreTie(current.teams) : null;

  const qualifiedKey = current?.qualifiedTeamIds.join(",") ?? "";
  useEffect(() => {
    if (!qualifiedKey) return;
    setQualifiedSelection(qualifiedKey.split(",").filter(Boolean));
  }, [qualifiedKey]);

  if (!current) {
    if (error) {
      return (
        <JudgeShellMessage
          title="Kompetisi tidak dapat dibuka"
          description={error}
          onRetry={() => void hydrateGame(gameId, { role: "judge" })}
        />
      );
    }
    return <JudgeLoading />;
  }

  const paused = current.gameStatus === "PAUSED";
  const pausable = paused || canPauseCompetition(current.gameStatus);
  const undoCount = actionHistory.length;
  const claimedIds = activeQuestion
    ? new Set(getClaimedAnswerIdsForTeamQuestion(current, activeQuestion.id))
    : new Set<string>();

  function openDisplay() {
    const href = isOffline() ? offlineDisplayPath(gameId) : gameDisplayPath(gameId);
    window.open(href, `family100-display-${gameId}`, "noopener,noreferrer");
  }

  return (
    <div
      className="relative flex min-h-dvh flex-col bg-ink-950 lg:h-dvh"
      data-testid="competition-judge"
    >
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-border px-3 sm:px-4">
        <Logo compact href="/dashboard" prefetch={false} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-sm font-bold text-paper sm:text-base">{current.name}</p>
          <p className="text-xs text-muted-foreground">
            Babak {current.currentRoundNumber} · {getStatusLabel(current.gameStatus, "competition")}
          </p>
        </div>
        <div className="hidden sm:flex flex-wrap justify-end gap-1 max-w-[50%]">
          {rankedTeams.map((team) => (
            <span
              key={team.id}
              className={cn(
                "rounded border px-2 py-0.5 text-xs",
                team.id === activeTeam?.id ? "border-signal text-signal" : "border-border text-muted-foreground",
              )}
            >
              {team.teamName}: {team.totalScore}
            </span>
          ))}
        </div>
        <SoundToggle />
        <Button type="button" variant="outline" size="sm" onClick={openDisplay}>
          <Monitor className="h-4 w-4" />
          <span className="hidden sm:inline">Display</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy || undoCount === 0}
          onClick={() => void handleUndo()}
        >
          <Undo2 className="h-4 w-4" />
          {undoCount}
        </Button>
        {pausable ? (
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void handlePauseToggle()}>
            {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </Button>
        ) : null}
        <span className="text-[0.62rem] uppercase tracking-wider text-muted-foreground hidden lg:inline">
          {displayConnected ? "Display terhubung" : "Display offline"}
        </span>
      </header>

      {error ? (
        <div className="border-b border-red-400/30 bg-red-500/10 px-4 py-2 text-sm text-red-200">{error}</div>
      ) : null}

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 overflow-y-auto p-4 lg:flex-row lg:overflow-hidden">
        <h1 className="sr-only">{COMPETITION_STATUS_LABELS[current.gameStatus]}</h1>
        <JudgeAside className="flex flex-1 flex-col gap-4 lg:min-w-0 lg:overflow-y-auto">
          {activeQuestion && activeTeam ? (
            <>
              <section className="surface p-5">
                <p className="eyebrow text-signal">{activeTeam.teamName}</p>
                <p className="mt-2 font-display text-xl font-bold text-paper">
                  {activeQuestion.questionSnapshot.questionText}
                </p>
                {activeMember ? (
                  <p className="mt-2 text-sm text-muted-foreground">Giliran: {activeMember.memberName}</p>
                ) : null}
              </section>

              {current.gameStatus === "COLLECTING_ANSWERS" ? (
                <section className="surface space-y-3 p-5">
                  <LabelRow label="Jawaban anggota" />
                  <FormRow>
                    <Input
                      value={answerInput}
                      onChange={(event) => setAnswerInput(event.target.value)}
                      placeholder={activeMember ? `Jawaban ${activeMember.memberName}...` : "Semua sudah menjawab"}
                      disabled={busy || !activeMember}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") void handleSubmitAnswer();
                      }}
                    />
                    <Button
                      type="button"
                      variant="gold"
                      disabled={busy || !activeMember || !answerInput.trim()}
                      data-testid="submit-member-answer"
                      onClick={() => void handleSubmitAnswer()}
                    >
                      Kirim
                    </Button>
                  </FormRow>
                  <SubmittedAnswersList answers={questionAnswers} team={activeTeam} />
                  <Button
                    type="button"
                    variant="gold"
                    className="w-full"
                    disabled={busy || !allMembersAnswered}
                    data-testid="start-validation"
                    onClick={() => void handleStartValidation()}
                  >
                    Mulai Validasi
                  </Button>
                </section>
              ) : null}

              {current.gameStatus === "VALIDATING" ? (
                <section className="space-y-3">
                  {questionAnswers.map((answer) => (
                    <MemberValidationCard
                      key={answer.id}
                      answer={answer}
                      team={activeTeam}
                      question={activeQuestion}
                      claimedIds={claimedIds}
                      busy={busy}
                      overrideId={overrideByMember[answer.id] ?? ""}
                      onOverrideId={(value) =>
                        setOverrideByMember((prev) => ({ ...prev, [answer.id]: value }))
                      }
                      onAccept={(matchedId) => void runAction(() => acceptAnswer(answer.id, matchedId))}
                      onReject={() => void runAction(() => rejectAnswer(answer.id))}
                      onOverride={() => {
                        const id = overrideByMember[answer.id];
                        if (!id) return;
                        void runAction(() => manualOverride(answer.id, id));
                      }}
                    />
                  ))}
                  <Button
                    type="button"
                    variant="gold"
                    className="w-full"
                    disabled={busy || !allMembersValidated}
                    data-testid="reveal-answers"
                    onClick={() => void runAction(() => revealAnswers())}
                  >
                    Buka Kunci Jawaban
                  </Button>
                </section>
              ) : null}

              {current.gameStatus === "REVEAL" ? (
                <section className="surface p-5 space-y-3">
                  <p className="text-sm text-muted-foreground">Kunci sudah dibuka untuk audiens. Simpan skor tim ini.</p>
                  <Button
                    type="button"
                    variant="gold"
                    disabled={busy}
                    data-testid="save-question-score"
                    onClick={() => setConfirmSaveScore(true)}
                  >
                    Simpan Skor Pertanyaan
                  </Button>
                </section>
              ) : null}

              {current.gameStatus === "QUESTION_SCORED" ? (
                <section className="surface p-5">
                  <Button
                    type="button"
                    variant="gold"
                    className="w-full"
                    disabled={busy}
                    data-testid="advance-after-score"
                    onClick={() => void runAction(() => advanceAfterScore())}
                  >
                    Lanjut
                  </Button>
                </section>
              ) : null}

              <CompetitionJudgeAnswerKey question={activeQuestion} answersRevealed={activeQuestion.answersRevealed} />
            </>
          ) : null}

          {current.gameStatus === "ROUND_COMPLETE" || current.gameStatus === "ADVANCEMENT" ? (
            <RoundCompleteSection
              game={current}
              ranked={rankedTeams}
              topTie={topTie}
              qualifiedSelection={qualifiedSelection}
              onToggleQualified={(teamId) => {
                setQualifiedSelection((ids) =>
                  ids.includes(teamId) ? ids.filter((id) => id !== teamId) : [...ids, teamId],
                );
              }}
              busy={busy}
              onSelectQualified={() => void runAction(() => selectQualifiedTeams(qualifiedSelection))}
              onCreateNextRound={(input) => void runAction(() => createNextRound(input))}
              onFinish={() => void runAction(() => finishGame())}
            />
          ) : null}

          {current.gameStatus === "ROUND_COMPLETE" && topTie?.isTie ? (
            <CompetitionTieBreakerPanel game={current} busy={busy} compact />
          ) : null}

          {current.gameStatus === "TIE_BREAKER" ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Kontrol rebutan di bawah atau buka{" "}
                <Link href={gameTieBreakerPath(gameId)} className="text-signal underline">
                  halaman rebutan
                </Link>
                .
              </p>
              <CompetitionTieBreakerPanel game={current} busy={busy} compact />
            </div>
          ) : null}

          {current.gameStatus === "GAME_COMPLETED" ? (
            <section className="surface p-5 text-center">
              <p className="font-display text-xl font-bold text-paper">Kompetisi selesai</p>
              <ol className="mt-4 space-y-2 text-left">
                {rankedTeams.map((team, index) => (
                  <li key={team.id} className="flex justify-between text-sm">
                    <span>
                      {index + 1}. {team.teamName}
                    </span>
                    <span className="text-signal font-semibold">{team.totalScore}</span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </JudgeAside>
      </main>

      <ConfirmDialog
        open={confirmSaveScore}
        onOpenChange={setConfirmSaveScore}
        title="Simpan skor pertanyaan?"
        description="Poin akan ditambahkan ke skor total tim dan tidak dapat diubah tanpa undo."
        confirmLabel="Simpan Skor"
        busy={busy}
        onConfirm={() => {
          setConfirmSaveScore(false);
          void runAction(() => saveQuestionScore());
        }}
      />

      {paused ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/85 backdrop-blur-sm">
          <div className="surface max-w-sm p-6 text-center">
            <p className="font-display text-xl font-bold text-paper">Permainan Dijeda</p>
            <Button type="button" variant="gold" className="mt-4" disabled={busy} onClick={() => void handlePauseToggle()}>
              Lanjutkan
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );

  async function handleSubmitAnswer() {
    const result = await submitMemberAnswer(answerInput.trim());
    if (!result.ok) {
      toast.error("Gagal mengirim jawaban", { description: result.error.message });
      return;
    }
    setAnswerInput("");
  }

  async function handleStartValidation() {
    const result = await startValidation();
    if (!result.ok) {
      toast.error("Validasi gagal dimulai", { description: result.error.message });
    }
  }

  async function handleUndo() {
    const result = await undoLastAction();
    if (!result.ok) {
      toast.error("Undo gagal", { description: result.error.message });
      return;
    }
    toast.success("Aksi terakhir dibatalkan");
  }

  async function handlePauseToggle() {
    const result = paused ? await resumeGame() : await pauseGame();
    if (!result.ok) {
      toast.error("Gagal mengubah status jeda", { description: result.error.message });
    }
  }

  async function runAction(action: () => Promise<{ ok: boolean; error?: { message: string } }>) {
    const result = await action();
    if (!result.ok) {
      toast.error("Aksi gagal", { description: result.error?.message });
    }
  }
}

function JudgeAside({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <aside className={className}>{children}</aside>;
}

function LabelRow({ label }: { label: string }) {
  return <p className="text-sm font-medium text-paper">{label}</p>;
}

function FormRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2 sm:flex-row">{children}</div>;
}

function SubmittedAnswersList({
  answers,
  team,
}: {
  answers: MemberAnswerState[];
  team: CompetitionTeam;
}) {
  if (answers.length === 0) return null;
  return (
    <ul className="space-y-1 text-sm text-muted-foreground">
      {answers.map((answer) => {
        const member = team.members.find((m) => m.id === answer.memberId);
        return (
          <li key={answer.id}>
            {member?.memberName}: {answer.submittedAnswer}
          </li>
        );
      })}
    </ul>
  );
}

function MemberValidationCard({
  answer,
  team,
  question,
  claimedIds,
  busy,
  overrideId,
  onOverrideId,
  onAccept,
  onReject,
  onOverride,
}: {
  answer: MemberAnswerState;
  team: CompetitionTeam;
  question: TeamQuestionState;
  claimedIds: Set<string>;
  busy: boolean;
  overrideId: string;
  onOverrideId: (value: string) => void;
  onAccept: (matchedId: string) => void;
  onReject: () => void;
  onOverride: () => void;
}) {
  const member = team.members.find((m) => m.id === answer.memberId);
  const match = matchAnswer(answer.submittedAnswer, question.answerSnapshots, [...claimedIds]);
  const suggestions =
    answer.validationStatus === "PENDING"
      ? match.status === "match"
        ? match.candidates
        : suggestAnswerCandidates(answer.submittedAnswer, question.answerSnapshots, claimedIds)
      : [];

  return (
    <article className="surface space-y-3 p-4">
      <div className="flex justify-between gap-2">
        <div>
          <p className="text-xs text-muted-foreground">{member?.memberName}</p>
          <p className="font-display font-semibold text-paper">&ldquo;{answer.submittedAnswer}&rdquo;</p>
        </div>
        <span className="text-xs font-semibold uppercase text-muted-foreground">
          {VALIDATION_LABELS[answer.validationStatus]}
        </span>
      </div>
      {answer.validationStatus === "PENDING" ? (
        <>
          {suggestions.length > 0 ? (
            <ul className="space-y-2">
              {suggestions.map((candidate) => (
                <li
                  key={candidate.answerId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2"
                >
                  <span className="text-sm">
                    {candidate.answerText} ({candidate.points} poin)
                    {candidate.matchedBy === "alias" ? (
                      <span className="ml-1 text-xs text-muted-foreground">cocok alias</span>
                    ) : null}
                  </span>
                  <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => onAccept(candidate.answerId)}>
                    Terima
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">Tidak ada kandidat otomatis.</p>
          )}
          <FormRow>
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={onReject}>
              Tolak
            </Button>
            <Select value={overrideId} onValueChange={onOverrideId}>
              <SelectTrigger className="h-9 w-full sm:w-[220px]">
                <SelectValue placeholder="Override manual" />
              </SelectTrigger>
              <SelectContent>
                {question.answerSnapshots.map((snapshot) => (
                  <SelectItem key={snapshot.id} value={snapshot.id}>
                    {snapshot.displayOrder}. {snapshot.answerText}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="button" size="sm" variant="gold" disabled={busy || !overrideId} onClick={onOverride}>
              Terapkan
            </Button>
          </FormRow>
        </>
      ) : answer.matchedAnswerText ? (
        <p className="text-sm text-signal">
          {answer.validationStatus === "DUPLICATE" ? "Duplikat kunci: " : "Cocok: "}
          {answer.matchedAnswerText}
          {answer.awardedPoints > 0 ? ` (+${answer.awardedPoints})` : ""}
        </p>
      ) : null}
    </article>
  );
}

function CompetitionJudgeAnswerKey({
  question,
  answersRevealed,
}: {
  question: TeamQuestionState;
  answersRevealed: boolean;
}) {
  const revealed = answersRevealed;
  return (
    <section className="surface p-4" aria-label="Kunci jawaban juri" data-testid="competition-answer-key">
      <div className="mb-2 flex justify-between">
        <p className="eyebrow">Kunci Jawaban</p>
        <span className="text-[0.62rem] uppercase text-muted-foreground">Privat juri</span>
      </div>
      <ol className="space-y-2">
        {question.answerSnapshots
          .slice()
          .sort((a, b) => a.displayOrder - b.displayOrder)
          .map((answer, index) => (
            <li
              key={answer.id}
              className={cn(
                "rounded-md border px-3 py-2",
                revealed ? "border-signal/40" : "border-border bg-ink-950",
              )}
            >
              <p className="text-sm font-semibold text-paper">
                {index + 1}. {answer.answerText}{" "}
                <span className="text-signal">({answer.points})</span>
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

function RoundCompleteSection({
  game,
  ranked,
  topTie,
  qualifiedSelection,
  onToggleQualified,
  busy,
  onSelectQualified,
  onCreateNextRound,
  onFinish,
}: {
  game: CompetitionGameState;
  ranked: CompetitionTeam[];
  topTie: ReturnType<typeof detectTopScoreTie> | null;
  qualifiedSelection: TeamId[];
  onToggleQualified: (teamId: TeamId) => void;
  busy: boolean;
  onSelectQualified: () => void;
  onCreateNextRound: (input: import("@/engine/competition").CreateNextRoundParams) => void;
  onFinish: () => void;
}) {
  return (
    <section className="surface space-y-4 p-5">
      <div>
        <p className="eyebrow text-signal">Peringkat Babak</p>
        <ol className="mt-3 space-y-2">
          {ranked.map((team, index) => (
            <li key={team.id} className="flex justify-between text-sm">
              <span>
                {index + 1}. {team.teamName}
              </span>
              <span className="font-semibold text-signal">{team.totalScore}</span>
            </li>
          ))}
        </ol>
      </div>
      {topTie?.isTie ? (
        <p className="text-sm text-muted-foreground">
          Skor tertinggi seri. Gunakan babak rebutan di bawah atau{" "}
          <Link href={gameTieBreakerPath(game.gameId)} className="text-signal underline">
            halaman rebutan
          </Link>
          .
        </p>
      ) : null}
      <div>
        <p className="text-sm font-medium text-paper">Tim lolos</p>
        <ul className="mt-2 space-y-2">
          {game.teams.map((team) => (
            <li key={team.id}>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={qualifiedSelection.includes(team.id)}
                  onChange={() => onToggleQualified(team.id)}
                />
                {team.teamName}
              </label>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">
          Simpan tim lolos, lalu buat babak berikutnya dengan soal baru (riwayat babak sebelumnya tetap tersimpan).
        </p>
        <FormRow>
          <Button type="button" variant="outline" disabled={busy} onClick={onSelectQualified}>
            Simpan Tim Lolos
          </Button>
          <Button type="button" variant="gold" disabled={busy} onClick={onFinish}>
            Akhiri Kompetisi
          </Button>
        </FormRow>
      </div>
      {game.gameStatus === "ADVANCEMENT" && game.qualifiedTeamIds.length >= 2 ? (
        <NextRoundAssigner
          game={game}
          busy={busy}
          onCreateNextRound={onCreateNextRound}
        />
      ) : null}
    </section>
  );
}

function NextRoundAssigner({
  game,
  busy,
  onCreateNextRound,
}: {
  game: CompetitionGameState;
  busy: boolean;
  onCreateNextRound: (input: import("@/engine/competition").CreateNextRoundParams) => void;
}) {
  const bank = useQuestionBank();
  const qualified = game.teams.filter((team) => game.qualifiedTeamIds.includes(team.id));
  const usedQuestionIds = new Set(game.teamQuestions.map((q) => q.questionSnapshot.id));
  const eligible = (bank ?? []).filter(
    (q) => q.answers.length === 10 && (game.allowDuplicateQuestions || !usedQuestionIds.has(q.id)),
  );
  const [picks, setPicks] = useState<Record<string, string>>({});

  return (
    <div className="rounded-lg border border-border p-4">
      <p className="text-sm font-medium text-paper">Babak berikutnya</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Pilih 1 soal baru untuk setiap tim lolos, lalu mulai babak baru.
      </p>
      <div className="mt-3 space-y-3">
        {qualified.map((team) => (
          <div key={team.id}>
            <label className="text-xs text-muted-foreground">{team.teamName}</label>
            <select
              className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={picks[team.id] ?? ""}
              onChange={(e) => setPicks((prev) => ({ ...prev, [team.id]: e.target.value }))}
            >
              <option value="">Pilih pertanyaan…</option>
              {eligible.map((question) => (
                <option key={question.id} value={question.id}>
                  {question.questionText}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      <Button
        type="button"
        className="mt-3"
        disabled={busy || qualified.some((team) => !picks[team.id])}
        onClick={() => {
          void (async () => {
            const { buildQuestionSnapshots } = await import(
              "@/features/team-management/competition-service"
            );
            const { createId } = await import("@/lib/id");
            const assignments = [];
            for (const team of qualified) {
              const questionId = picks[team.id];
              if (!questionId) return;
              const snapshots = await buildQuestionSnapshots([questionId]);
              assignments.push({
                teamId: team.id,
                questions: snapshots.map((s) => ({
                  questionSnapshot: s.questionSnapshot,
                  answerSnapshots: s.answerSnapshots,
                })),
              });
            }
            onCreateNextRound({
              roundId: createId("round"),
              assignments,
            });
          })();
        }}
      >
        Buat Babak Berikutnya
      </Button>
    </div>
  );
}

function JudgeLoading() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-ink-950 px-6">
      <div className="text-center">
        <Logo href={null} subtitle="Panel Juri Kompetisi" />
        <p className="mt-4 text-sm text-muted-foreground">Memuat kompetisi...</p>
      </div>
    </div>
  );
}

function JudgeShellMessage({
  title,
  description,
  onRetry,
}: {
  title: string;
  description: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-ink-950 px-4">
      <div className="surface w-full max-w-md p-7 text-center">
        <AlertTriangle className="mx-auto h-6 w-6 text-gold-200" />
        <h1 className="mt-4 font-display text-xl font-semibold text-paper">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        <Button type="button" variant="gold" className="mt-6" onClick={onRetry}>
          <RotateCcw className="h-4 w-4" />
          Coba Lagi
        </Button>
        <Link href="/dashboard" className={cn(buttonVariants({ variant: "outline" }), "mt-2 block")}>
          Dashboard
        </Link>
      </div>
    </div>
  );
}