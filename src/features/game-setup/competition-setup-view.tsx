"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useQuestionBank } from "@/hooks/use-bank-data";
import {
  COMPETITION_ANSWERS_REQUIRED,
  MAX_MEMBERS,
  MAX_QUESTIONS_PER_TEAM,
  MAX_TEAMS,
  MIN_MEMBERS,
  MIN_QUESTIONS_PER_TEAM,
  MIN_TEAMS,
} from "@/engine/competition/game-rules";
import {
  assignAndStartCompetition,
  createCompetitionDraft,
  defaultCompetitionSetup,
} from "@/features/team-management/competition-service";
import { commitStateWithoutAction } from "@/database/repositories/games-repository";
import { getErrorMessage } from "@/lib/errors";
import { gameJudgePath, gameSetupPath } from "@/lib/game-routes";
import { cn } from "@/lib/utils";
import type { CompetitionSetupTeamInput, CompetitionSetupValues } from "@/types";
import { competitionSetupSchema } from "@/validations/competition";

type Step = "teams" | "questions" | "assign" | "review";

const STEPS: Step[] = ["teams", "questions", "assign", "review"];

export function CompetitionSetupView() {
  const router = useRouter();
  const bank = useQuestionBank();
  const [step, setStep] = useState<Step>("teams");
  const [busy, setBusy] = useState(false);
  const [setup, setSetup] = useState<CompetitionSetupValues>(defaultCompetitionSetup);
  const [assignments, setAssignments] = useState<Record<string, string[]>>({});
  const [draftGameId, setDraftGameId] = useState<string | null>(null);
  const [teamIds, setTeamIds] = useState<string[]>([]);

  const eligibleQuestions = useMemo(
    () => (bank ?? []).filter((q) => q.answers.length === COMPETITION_ANSWERS_REQUIRED),
    [bank],
  );

  function updateTeam(index: number, patch: Partial<CompetitionSetupTeamInput>) {
    setSetup((prev) => ({
      ...prev,
      teams: prev.teams.map((team, i) => (i === index ? { ...team, ...patch } : team)),
    }));
  }

  function addTeam() {
    if (setup.teams.length >= MAX_TEAMS) return;
    setSetup((prev) => ({
      ...prev,
      teams: [
        ...prev.teams,
        {
          teamName: `Tim ${String.fromCharCode(65 + prev.teams.length)}`,
          members: ["Anggota 1", "Anggota 2"],
          questionsCount: 2,
        },
      ],
    }));
  }

  function removeTeam(index: number) {
    if (setup.teams.length <= MIN_TEAMS) return;
    setSetup((prev) => ({
      ...prev,
      teams: prev.teams.filter((_, i) => i !== index),
    }));
  }

  async function goAssign() {
    const parsed = competitionSetupSchema.safeParse(setup);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Konfigurasi tidak valid.");
      return;
    }
    setBusy(true);
    try {
      const { gameId, state } = await createCompetitionDraft(parsed.data);
      setDraftGameId(gameId);
      setTeamIds(state.teams.map((t) => t.id));
      const initial: Record<string, string[]> = {};
      state.teams.forEach((team, index) => {
        initial[team.id] = Array.from({ length: parsed.data.teams[index]?.questionsCount ?? 1 }, () => "");
      });
      setAssignments(initial);
      sessionStorage.setItem(
        `family100:comp-counts:${gameId}`,
        JSON.stringify(
          Object.fromEntries(
            state.teams.map((team, index) => [team.id, parsed.data.teams[index]?.questionsCount ?? 1]),
          ),
        ),
      );
      setStep("assign");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function startGame() {
    if (!draftGameId || teamIds.length === 0) return;
    setBusy(true);
    try {
      const { loadGameRecord } = await import("@/database/repositories/games-repository");
      const record = await loadGameRecord(draftGameId);
      if (!record || record.mode !== "competition" || !("mode" in record.state) || record.state.mode !== "competition") {
        throw new Error("Draft kompetisi tidak ditemukan.");
      }

      const countsRaw = sessionStorage.getItem(`family100:comp-counts:${draftGameId}`);
      const counts = countsRaw ? (JSON.parse(countsRaw) as Record<string, number>) : {};

      const assignmentList = teamIds.map((teamId) => ({
        teamId,
        questionIds: (assignments[teamId] ?? []).filter(Boolean),
      }));

      const started = await assignAndStartCompetition(record.state, assignmentList, counts);
      await commitStateWithoutAction(started);
      sessionStorage.removeItem(`family100:comp-counts:${draftGameId}`);
      toast.success("Kompetisi siap dimulai.");
      router.push(gameSetupPath(draftGameId));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const stepIndex = STEPS.indexOf(step);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-paper">
        <ArrowLeft className="h-3.5 w-3.5" />
        Dashboard
      </Link>
      <p className="eyebrow mt-6">Mode Kompetisi</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-paper sm:text-4xl">Setup Multi-Tim</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Atur tim, anggota, jumlah pertanyaan, lalu pilih soal berbeda untuk setiap tim.
      </p>

      <ol className="mt-6 flex flex-wrap gap-2 text-xs uppercase tracking-wide text-muted-foreground">
        {STEPS.map((item, index) => (
          <li
            key={item}
            className={cn(
              "rounded-full border px-3 py-1",
              index === stepIndex ? "border-primary text-primary" : "border-border",
            )}
          >
            {index + 1}. {item}
          </li>
        ))}
      </ol>

      {step === "teams" ? (
        <section className="mt-8 space-y-6">
          <div>
            <Label htmlFor="event-name">Nama acara</Label>
            <Input
              id="event-name"
              className="mt-1.5"
              value={setup.name}
              onChange={(e) => setSetup((prev) => ({ ...prev, name: e.target.value }))}
            />
          </div>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-4 py-3">
            <div>
              <p className="text-sm font-medium text-paper">Izinkan soal duplikat</p>
              <p className="text-xs text-muted-foreground">Default: setiap soal hanya sekali dalam satu permainan.</p>
            </div>
            <Switch
              checked={setup.allowDuplicateQuestions}
              onCheckedChange={(checked) =>
                setSetup((prev) => ({ ...prev, allowDuplicateQuestions: checked }))
              }
            />
          </div>

          {setup.teams.map((team, teamIndex) => (
            <div key={teamIndex} className="rounded-lg border border-border p-4">
              <div className="flex items-center justify-between gap-2">
                <Label>Tim {teamIndex + 1}</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={setup.teams.length <= MIN_TEAMS}
                  onClick={() => removeTeam(teamIndex)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <Input
                className="mt-2"
                value={team.teamName}
                onChange={(e) => updateTeam(teamIndex, { teamName: e.target.value })}
              />
              <p className="mt-3 text-xs text-muted-foreground">Anggota ({team.members.length}/{MAX_MEMBERS})</p>
              <div className="mt-2 space-y-2">
                {team.members.map((member, memberIndex) => (
                  <div key={memberIndex} className="flex gap-2">
                    <Input
                      value={member}
                      onChange={(e) => {
                        const members = [...team.members];
                        members[memberIndex] = e.target.value;
                        updateTeam(teamIndex, { members });
                      }}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={team.members.length <= MIN_MEMBERS}
                      onClick={() =>
                        updateTeam(teamIndex, {
                          members: team.members.filter((_, i) => i !== memberIndex),
                        })
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                disabled={team.members.length >= MAX_MEMBERS}
                onClick={() =>
                  updateTeam(teamIndex, {
                    members: [...team.members, `Anggota ${team.members.length + 1}`],
                  })
                }
              >
                <Plus className="h-4 w-4" />
                Tambah anggota
              </Button>
            </div>
          ))}

          <Button type="button" variant="outline" onClick={addTeam} disabled={setup.teams.length >= MAX_TEAMS}>
            <Plus className="h-4 w-4" />
            Tambah tim
          </Button>

          <div className="flex justify-end gap-2">
            <Button type="button" onClick={() => setStep("questions")}>
              Lanjut
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </section>
      ) : null}

      {step === "questions" ? (
        <section className="mt-8 space-y-4">
          {setup.teams.map((team, teamIndex) => (
            <div key={teamIndex} className="flex items-center justify-between gap-4 rounded-lg border border-border px-4 py-3">
              <p className="font-medium text-paper">{team.teamName}</p>
              <div className="flex items-center gap-2">
                <Label className="text-xs text-muted-foreground">Jumlah pertanyaan</Label>
                <Input
                  type="number"
                  className="w-20"
                  min={MIN_QUESTIONS_PER_TEAM}
                  max={MAX_QUESTIONS_PER_TEAM}
                  value={team.questionsCount}
                  onChange={(e) =>
                    updateTeam(teamIndex, {
                      questionsCount: Number(e.target.value) || MIN_QUESTIONS_PER_TEAM,
                    })
                  }
                />
              </div>
            </div>
          ))}
          <div className="flex justify-between gap-2">
            <Button type="button" variant="outline" onClick={() => setStep("teams")}>
              Kembali
            </Button>
            <Button type="button" disabled={busy} onClick={() => void goAssign()}>
              Pilih soal
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </section>
      ) : null}

      {step === "assign" ? (
        <section className="mt-8 space-y-6">
          <p className="text-sm text-muted-foreground">
            Hanya soal dengan tepat {COMPETITION_ANSWERS_REQUIRED} jawaban yang ditampilkan
            ({eligibleQuestions.length} tersedia).
          </p>
          {teamIds.map((teamId, index) => {
            const team = setup.teams[index];
            const slots = assignments[teamId] ?? [];
            return (
              <div key={teamId} className="rounded-lg border border-border p-4">
                <h2 className="font-display text-lg font-semibold text-paper">{team?.teamName}</h2>
                <div className="mt-3 space-y-3">
                  {slots.map((selected, slotIndex) => (
                    <div key={slotIndex}>
                      <Label>Pertanyaan {slotIndex + 1}</Label>
                      <select
                        className="mt-1.5 flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                        value={selected}
                        onChange={(e) => {
                          setAssignments((prev) => {
                            const next = [...(prev[teamId] ?? [])];
                            next[slotIndex] = e.target.value;
                            return { ...prev, [teamId]: next };
                          });
                        }}
                      >
                        <option value="">Pilih pertanyaan…</option>
                        {eligibleQuestions.map((question) => (
                          <option key={question.id} value={question.id}>
                            {question.questionText}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          <div className="flex justify-between gap-2">
            <Button type="button" variant="outline" onClick={() => setStep("questions")}>
              Kembali
            </Button>
            <Button type="button" onClick={() => setStep("review")}>
              Review
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </section>
      ) : null}

      {step === "review" ? (
        <section className="mt-8 space-y-4">
          <div className="rounded-lg border border-border p-4 text-sm">
            <p>
              <span className="text-muted-foreground">Acara:</span> {setup.name}
            </p>
            <p className="mt-1">
              <span className="text-muted-foreground">Tim:</span> {setup.teams.length}
            </p>
            <p className="mt-1">
              <span className="text-muted-foreground">Total pertanyaan:</span>{" "}
              {setup.teams.reduce((sum, team) => sum + team.questionsCount, 0)}
            </p>
            <ul className="mt-3 space-y-2">
              {setup.teams.map((team, index) => (
                <li key={index}>
                  <strong className="text-paper">{team.teamName}</strong> — {team.members.length} anggota,{" "}
                  {team.questionsCount} pertanyaan
                </li>
              ))}
            </ul>
          </div>
          <div className="flex justify-between gap-2">
            <Button type="button" variant="outline" onClick={() => setStep("assign")}>
              Kembali
            </Button>
            <Button type="button" disabled={busy} onClick={() => void startGame()}>
              Mulai Kompetisi
            </Button>
          </div>
          {draftGameId ? (
            <p className="text-xs text-muted-foreground">
              Setelah mulai, buka lobby dual-window di {gameJudgePath(draftGameId)}.
            </p>
          ) : null}
        </section>
      ) : null}

      <p className="mt-10 text-center text-sm text-muted-foreground">
        Ingin mode Face Off klasik?{" "}
        <Link href="/game/setup?mode=classic" className={cn(buttonVariants({ variant: "link" }), "h-auto p-0")}>
          Buka setup klasik
        </Link>
      </p>
    </div>
  );
}
