"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, Info, Search, Sparkles, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { matchAnswer } from "@/engine/answer-matcher";
import { getFaceOffProgress, getTeamName } from "@/engine/game-rules";
import { useSoundEffect } from "@/lib/sounds";
import { useGameStore } from "@/stores/game-store";
import type { GameState } from "@/types";

interface AnswerInputProps {
  game: GameState;
  busy: boolean;
}

function confirmLabelFor(game: GameState): string {
  if (game.gameStatus === "FACE_OFF") return "Konfirmasi Jawaban";
  if (game.gameStatus === "STEAL") return "Buka & Menangkan Steal";
  return "Buka Jawaban";
}

function wrongLabelFor(game: GameState): string {
  if (game.gameStatus === "FACE_OFF") return "Catat Salah";
  if (game.gameStatus === "STEAL") return "Tandai Salah";
  return "Tandai Salah";
}

export function AnswerInput({ game, busy }: AnswerInputProps) {
  const submitAnswer = useGameStore((state) => state.submitAnswer);
  const confirmAnswer = useGameStore((state) => state.confirmAnswer);
  const manualOverride = useGameStore((state) => state.manualOverride);
  const markWrongAnswer = useGameStore((state) => state.markWrongAnswer);
  const play = useSoundEffect();
  const [overrideAnswerId, setOverrideAnswerId] = useState<string | null>(null);

  const [text, setText] = useState(game.pendingAnswerInput);
  const [inputError, setInputError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setText(game.pendingAnswerInput);
  }, [game.pendingAnswerInput, game.currentRoundId]);

  useEffect(() => {
    setInputError(null);
    setOverrideAnswerId(null);
  }, [game.gameStatus, game.currentRoundId]);

  const faceOffProgress = useMemo(
    () => (game.gameStatus === "FACE_OFF" ? getFaceOffProgress(game) : null),
    [game],
  );

  const canAnswer =
    game.gameStatus === "FACE_OFF"
      ? !faceOffProgress?.answeringLocked
      : game.gameStatus === "MAIN_PLAY"
        ? true
        : game.gameStatus === "STEAL"
          ? game.stealStatus === "in_progress"
          : false;

  const dirty = text !== game.pendingAnswerInput;
  const pendingInput = game.pendingAnswerInput;
  const hasSubmitted = pendingInput.trim().length > 0 && !dirty;

  const matchResult = useMemo(() => {
    if (!hasSubmitted) return null;
    return matchAnswer(pendingInput, game.answers, game.revealedAnswerIds);
  }, [game.answers, game.revealedAnswerIds, hasSubmitted, pendingInput]);

  const currentTeamName =
    game.gameStatus === "FACE_OFF"
      ? getTeamName(game, game.faceOffTeamId)
      : getTeamName(game, game.stealTeamId ?? game.activeTeamId);

  const placeholder =
    game.gameStatus === "FACE_OFF"
      ? `Ketik jawaban untuk ${currentTeamName}...`
      : game.gameStatus === "STEAL"
        ? `Ketik jawaban steal untuk ${currentTeamName}...`
        : `Ketik jawaban ${currentTeamName}...`;

  function focusInputIfUsable(state: GameState) {
    if (state.gameStatus === "ROUND_COMPLETED" || state.gameStatus === "GAME_COMPLETED") return;
    if (state.gameStatus === "PAUSED") return;
    if (state.gameStatus === "FACE_OFF" && getFaceOffProgress(state).answeringLocked) return;
    window.requestAnimationFrame(() => {
      inputRef.current?.focus({ preventScroll: true });
    });
  }

  function handleCheck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canAnswer || busy) return;
    if (text.trim().length === 0) {
      setInputError("Ketik jawaban peserta terlebih dahulu.");
      inputRef.current?.focus();
      return;
    }

    const result = submitAnswer(text);
    if (!result.ok) {
      setInputError(result.error.message);
      return;
    }
    setInputError(null);
  }

  async function handleConfirm(answerId: string) {
    if (busy) return;
    const result = await confirmAnswer(answerId);
    if (!result.ok) {
      toast.error("Jawaban belum bisa dibuka", { description: result.error.message });
      return;
    }
    play("correct");
    if (result.events.some((event) => event.type === "ROUND_COMPLETED")) {
      window.setTimeout(() => play("roundComplete"), 360);
    }
    setInputError(null);
    setOverrideAnswerId(null);
    focusInputIfUsable(result.state);
  }

  async function handleOverride() {
    if (busy || !overrideAnswerId) return;
    const result = await manualOverride(overrideAnswerId);
    if (!result.ok) {
      toast.error("Override belum bisa diterapkan", { description: result.error.message });
      return;
    }
    play("correct");
    if (result.events.some((event) => event.type === "ROUND_COMPLETED")) {
      window.setTimeout(() => play("roundComplete"), 360);
    }
    setInputError(null);
    setOverrideAnswerId(null);
    focusInputIfUsable(result.state);
  }

  async function handleMarkWrong() {
    if (busy) return;
    const result = await markWrongAnswer();
    if (!result.ok) {
      toast.error("Tidak dapat menandai salah", { description: result.error.message });
      return;
    }

    play("wrong");
    if (result.events.some((event) => event.type === "STRIKE_ADDED")) {
      window.setTimeout(() => play("strike"), 130);
    }
    if (result.events.some((event) => event.type === "ROUND_COMPLETED")) {
      window.setTimeout(() => play("roundComplete"), 320);
    }
    setInputError(null);
    focusInputIfUsable(result.state);
  }

  const canCheck = canAnswer && !busy && dirty && text.trim().length > 0;
  const canMarkWrong = canAnswer && !busy && hasSubmitted && matchResult?.status !== "already_revealed";

  return (
    <section className="surface-raised p-3.5" aria-label="Input jawaban host">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <p className="eyebrow text-blue-200/70">Input Jawaban</p>
        {!canAnswer ? (
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-slate-500">
            Input terkunci
          </span>
        ) : null}
      </div>

      <form onSubmit={handleCheck} className="flex gap-2">
        <Input
          ref={inputRef}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setInputError(null);
          }}
          placeholder={placeholder}
          aria-label="Jawaban peserta"
          disabled={!canAnswer || busy}
          maxLength={140}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className="h-12 text-base"
          data-testid="answer-input"
        />
        <Button
          type="submit"
          variant="default"
          size="icon-lg"
          disabled={!canCheck}
          aria-label="Cocokkan jawaban"
          title="Cocokkan jawaban (Enter)"
          data-testid="check-answer"
        >
          <Search className="h-4 w-4" />
        </Button>
      </form>

      {inputError ? (
        <p role="alert" className="mt-2 text-xs text-red-200">
          {inputError}
        </p>
      ) : null}

      <div className="mt-2.5 min-h-[1.25rem] text-xs leading-relaxed text-slate-500" aria-live="polite">
        {!canAnswer ? (
          <span>
            {game.gameStatus === "ROUND_COMPLETED"
              ? "Ronde selesai. Konfirmasi hasil untuk membagikan poin."
              : game.gameStatus === "PAUSED"
                ? "Permainan sedang dijeda."
                : game.gameStatus === "STEAL"
                  ? "Kesempatan steal tidak sedang berlangsung."
                  : game.gameStatus === "FACE_OFF"
                    ? faceOffProgress?.allAnswersRevealed
                      ? "Semua jawaban sudah terbuka. Tentukan pemenang ronde."
                      : "Face off selesai. Lanjutkan ke Main Play."
                    : "Input jawaban belum tersedia pada fase ini."}
          </span>
        ) : dirty ? (
          "Tekan tombol cari atau Enter untuk mencocokkan jawaban terbaru."
        ) : hasSubmitted && matchResult ? (
          matchResult.status === "match"
            ? "Kandidat ditemukan. Periksa lalu konfirmasi untuk membuka jawaban."
            : matchResult.status === "already_revealed"
              ? "Jawaban itu sudah ada di papan. Minta jawaban lain."
              : "Belum ada jawaban yang cocok."
        ) : (
          "Ketik jawaban peserta lalu cocokkan. Sistem mencocokkan teks setelah normalisasi."
        )}
      </div>

      {hasSubmitted && matchResult ? (
        <div className="mt-3 space-y-2.5" data-testid="match-result">
          {matchResult.status === "match" ? (
            <>
              {matchResult.candidates.map((candidate, index) => (
                <div
                  key={candidate.answerId}
                  className="rounded-xl border border-gold-300/30 bg-gold-400/[0.08] p-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[0.6rem] font-bold uppercase tracking-[0.18em] text-gold-200/75">
                        <Sparkles className="mr-1 inline h-3 w-3" />
                        Cocok dengan jawaban
                      </p>
                      <p className="mt-1 truncate font-display text-base font-semibold text-white">
                        {candidate.answerText}
                      </p>
                    </div>
                    <span className="shrink-0 font-display text-xl font-extrabold text-gold-200">
                      {candidate.points}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="gold"
                    className="mt-3 w-full"
                    disabled={busy}
                    onClick={() => handleConfirm(candidate.answerId)}
                    data-testid={index === 0 ? "confirm-answer" : `confirm-answer-${candidate.answerId}`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {confirmLabelFor(game)}
                  </Button>
                </div>
              ))}
              {matchResult.candidates.length > 1 ? (
                <p className="text-xs text-slate-500">
                  Lebih dari satu jawaban cocok. Pilih jawaban yang dimaksud peserta.
                </p>
              ) : null}
            </>
          ) : matchResult.status === "already_revealed" ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-blue-300/20 bg-blue-500/[0.08] p-3 text-xs leading-relaxed text-blue-100"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">Jawaban sudah dibuka</p>
                <p className="mt-0.5 text-blue-100/70">
                  {matchResult.revealedCandidates.map((candidate) => candidate.answerText).join(", ")} sudah
                  ada di papan dan tidak dapat menghasilkan poin lagi. Minta jawaban lain dari peserta.
                </p>
              </div>
            </div>
          ) : (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-red-400/25 bg-red-500/[0.08] p-3 text-xs leading-relaxed text-red-100"
            >
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">Jawaban tidak ditemukan</p>
                <p className="mt-0.5 text-red-100/70">
                  Tidak ada jawaban atau alias yang cocok. Juri dapat menerima jawaban lewat override
                  manual, atau menandainya salah.
                </p>
              </div>
            </div>
          )}

          {hasSubmitted && matchResult?.status === "no_match" ? (
            <div className="space-y-2 rounded-xl border border-gold-300/20 bg-gold-400/[0.06] p-3">
              <p className="text-[0.62rem] font-bold uppercase tracking-[0.16em] text-gold-200/80">
                Override Manual
              </p>
              <p className="text-xs leading-relaxed text-slate-400">
                Jika juri menerima jawaban ini, pilih kunci jawaban yang dimaksud peserta.
              </p>
              <div className="grid gap-1.5">
                {game.answers
                  .filter((answer) => !game.revealedAnswerIds.includes(answer.id))
                  .sort((a, b) => a.displayOrder - b.displayOrder)
                  .map((answer) => (
                    <button
                      key={answer.id}
                      type="button"
                      onClick={() => setOverrideAnswerId(answer.id)}
                      className={`rounded-lg border px-3 py-2 text-left text-sm ${
                        overrideAnswerId === answer.id
                          ? "border-gold-300/50 bg-gold-400/10 text-white"
                          : "border-white/10 bg-white/[0.03] text-slate-200"
                      }`}
                      data-testid={`override-answer-${answer.id}`}
                    >
                      {answer.answerText} · {answer.points}
                    </button>
                  ))}
              </div>
              <Button
                type="button"
                variant="gold"
                className="w-full"
                disabled={busy || !overrideAnswerId}
                onClick={() => {
                  void handleOverride();
                }}
                data-testid="manual-override"
              >
                Terima lewat override
              </Button>
            </div>
          ) : null}

          {canMarkWrong ? (
            <Button
              type="button"
              variant="destructive-outline"
              className="w-full"
              disabled={busy}
              onClick={handleMarkWrong}
              data-testid="mark-wrong"
            >
              <XCircle className="h-4 w-4" />
              {wrongLabelFor(game)}
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
