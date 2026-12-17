import {
  matchAnswer,
  normalizeAnswerText,
  type MatchCandidate,
} from "./answer-matcher";
import {
  areAllAnswersRevealed,
  calculateRevealedPoints,
  FACE_OFF_START_TEAM_ID,
  getFaceOffProgress,
  getOpponentTeamId,
  getTeam,
  isTeamId,
  MAX_ANSWERS,
  MAX_ROUNDS,
  MAX_STRIKES,
  MAX_TEAM_NAME_LENGTH,
  MIN_ANSWERS,
  MIN_ROUNDS,
  MIN_TEAM_NAME_LENGTH,
  otherTeamId,
} from "./game-rules";
import { addPointsToTeam, calculateRoundPoints } from "./scoring";
import { canPause, canTransition, isAnsweringStatus } from "./state-machine";
import {
  TEAM_A_ID,
  TEAM_B_ID,
  type AnswerSnapshot,
  type CreateGameParams,
  type EngineError,
  type EngineEvent,
  type EngineResult,
  type FaceOffAttempt,
  type GameState,
  type JudgeDecision,
  type JudgeDecisionKind,
  type RoundCompletionReason,
  type RoundSnapshot,
  type TeamId,
} from "@/types";
import { parseGameState } from "@/validations/game";

function success(state: GameState, events: EngineEvent[] = []): EngineResult<GameState> {
  return { ok: true, state, events };
}

function failure(code: EngineError["code"], message: string): EngineResult<GameState> {
  return { ok: false, error: { code, message } };
}

function cloneAnswers(answers: AnswerSnapshot[]): AnswerSnapshot[] {
  return answers.map((answer) => ({ ...answer, aliases: [...answer.aliases] }));
}

function withJudgeDecision(
  state: GameState,
  decision: Omit<JudgeDecision, "id" | "roundId" | "createdAt">,
): GameState {
  const existing = state.judgeDecisions ?? [];
  return {
    ...state,
    judgeDecisions: [
      ...existing,
      {
        ...decision,
        id: `${state.currentRoundId}-dec-${existing.length + 1}`,
        roundId: state.currentRoundId,
        createdAt: Date.now(),
      },
    ],
  };
}

function currentAnsweringTeamId(state: GameState): TeamId | null {
  if (state.gameStatus === "FACE_OFF") return state.faceOffTeamId;
  if (state.gameStatus === "STEAL") return state.stealTeamId;
  return state.activeTeamId;
}

function validateRoundSnapshot(
  snapshot: RoundSnapshot | undefined | null,
  expectedRoundNumber?: number,
): EngineError | null {
  if (!snapshot || typeof snapshot !== "object") {
    return { code: "INVALID_QUESTION", message: "Data pertanyaan ronde tidak ditemukan." };
  }

  if (!snapshot.roundId || typeof snapshot.roundId !== "string") {
    return { code: "INVALID_QUESTION", message: "ID ronde tidak valid." };
  }

  if (
    !Number.isInteger(snapshot.roundNumber) ||
    snapshot.roundNumber < 1 ||
    snapshot.roundNumber > MAX_ROUNDS
  ) {
    return { code: "INVALID_QUESTION", message: "Nomor ronde tidak valid." };
  }

  if (expectedRoundNumber !== undefined && snapshot.roundNumber !== expectedRoundNumber) {
    return {
      code: "INVALID_QUESTION",
      message: `Urutan ronde tidak sesuai. Seharusnya ronde ${expectedRoundNumber}.`,
    };
  }

  if (
    !snapshot.question ||
    !snapshot.question.id ||
    !snapshot.question.questionText?.trim() ||
    !snapshot.question.categoryId ||
    !Number.isInteger(snapshot.question.surveyCount) ||
    snapshot.question.surveyCount < 0
  ) {
    return { code: "INVALID_QUESTION", message: "Pertanyaan ronde tidak lengkap." };
  }

  if (!Array.isArray(snapshot.answers)) {
    return { code: "INVALID_QUESTION", message: "Daftar jawaban tidak valid." };
  }

  if (snapshot.answers.length < MIN_ANSWERS || snapshot.answers.length > MAX_ANSWERS) {
    return {
      code: "INVALID_QUESTION",
      message: `Setiap pertanyaan harus memiliki ${MIN_ANSWERS}–${MAX_ANSWERS} jawaban.`,
    };
  }

  const answerIds = new Set<string>();
  const answerKeys = new Map<string, string>();
  for (const answer of snapshot.answers) {
    if (
      !answer ||
      !answer.id ||
      !answer.answerText?.trim() ||
      !Number.isInteger(answer.points) ||
      answer.points <= 0 ||
      !Array.isArray(answer.aliases)
    ) {
      return { code: "INVALID_ANSWER", message: "Ada jawaban yang tidak valid pada pertanyaan ini." };
    }

    if (answerIds.has(answer.id)) {
      return { code: "INVALID_ANSWER", message: "ID jawaban duplikat dalam satu pertanyaan." };
    }
    answerIds.add(answer.id);

    const keys = [answer.answerText, ...answer.aliases]
      .map((text) => normalizeAnswerText(String(text)))
      .filter(Boolean);

    for (const key of new Set(keys)) {
      const owner = answerKeys.get(key);
      if (owner && owner !== answer.id) {
        return {
          code: "INVALID_ANSWER",
          message: "Tidak boleh ada jawaban atau alias yang sama dalam satu pertanyaan.",
        };
      }
      answerKeys.set(key, answer.id);
    }
  }

  return null;
}

function validateTeamNames(teamAName: string, teamBName: string): EngineError | null {
  for (const name of [teamAName, teamBName]) {
    if (!name || name.trim().length < MIN_TEAM_NAME_LENGTH) {
      return { code: "INVALID_TEAM", message: "Nama tim wajib diisi." };
    }
    if (name.trim().length > MAX_TEAM_NAME_LENGTH) {
      return {
        code: "INVALID_TEAM",
        message: `Nama tim maksimal ${MAX_TEAM_NAME_LENGTH} karakter.`,
      };
    }
  }

  if (teamAName.trim() === teamBName.trim()) {
    // The baseline only requires both names to be filled. Kept as a valid
    // configuration to avoid inventing an extra restriction.
    return null;
  }

  return null;
}

function validateActiveAnsweringPhase(state: GameState): EngineError | null {
  if (!isAnsweringStatus(state.gameStatus)) {
    return {
      code: "INVALID_STATE",
      message: "Jawaban tidak dapat diproses pada fase permainan saat ini.",
    };
  }

  if (state.gameStatus === "FACE_OFF") {
    const progress = getFaceOffProgress(state);
    if (progress.answeringLocked) {
      return {
        code: "FACE_OFF_LOCKED",
        message: progress.allAnswersRevealed
          ? "Semua jawaban sudah ditemukan. Tentukan pemenang face off bila seri."
          : "Face off sudah memiliki tim unggulan. Mulai Main Play.",
      };
    }
  }

  if (state.gameStatus === "STEAL") {
    if (state.stealStatus !== "in_progress") {
      return { code: "STEAL_NOT_AVAILABLE", message: "Kesempatan steal tidak sedang berlangsung." };
    }
  }

  return null;
}

function requireActiveTeam(state: GameState): TeamId | null {
  const teamId = state.activeTeamId;
  return isTeamId(state, teamId) ? teamId : null;
}

function pushEvents(result: EngineResult<GameState>, events: EngineEvent[]): EngineResult<GameState> {
  if (!result.ok) return result;
  return { ok: true, state: result.state, events: [...events, ...result.events] };
}

function createFaceOffAttempt(
  state: GameState,
  teamId: TeamId,
  input: string,
  candidate: MatchCandidate | null,
): FaceOffAttempt {
  return {
    id: `${state.currentRoundId}-faceoff-${state.faceOffAnswers.length + 1}`,
    teamId,
    input: input.trim(),
    answerId: candidate?.answerId ?? null,
    answerText: candidate?.answerText ?? null,
    points: candidate?.points ?? 0,
    correct: Boolean(candidate),
    createdAt: Date.now(),
  };
}

function completeSteal(
  state: GameState,
  successOutcome: boolean,
): EngineResult<GameState> {
  if (state.gameStatus !== "STEAL") {
    return failure("STEAL_NOT_AVAILABLE", "Tidak ada kesempatan steal yang aktif.");
  }
  if (state.stealStatus !== "in_progress") {
    return failure("STEAL_ALREADY_RESOLVED", "Kesempatan steal sudah selesai.");
  }

  const stealTeamId = state.stealTeamId;
  const mainTeamId = state.mainTeamId;
  if (!isTeamId(state, stealTeamId) || !isTeamId(state, mainTeamId)) {
    return failure("INVALID_TEAM", "Tim untuk steal tidak valid.");
  }

  const winnerTeamId = successOutcome ? stealTeamId! : mainTeamId!;
  const nextState: GameState = withJudgeDecision(
    {
      ...state,
      stealStatus: successOutcome ? "won" : "lost",
      activeTeamId: winnerTeamId,
      pendingAnswerInput: "",
    },
    {
      kind: successOutcome ? "steal_success" : "steal_failed",
      input: state.pendingAnswerInput,
      answerId: null,
      answerText: null,
      points: 0,
      teamId: stealTeamId,
    },
  );

  const events: EngineEvent[] = [
    successOutcome
      ? { type: "STEAL_SUCCEEDED", teamId: stealTeamId! }
      : { type: "STEAL_FAILED", teamId: stealTeamId! },
  ];

  const completed = completeRound(nextState, winnerTeamId);
  return pushEvents(completed, events);
}

// ---------------------------------------------------------------------------
// Game creation & round setup
// ---------------------------------------------------------------------------

export function createGame(params: CreateGameParams): EngineResult<GameState> {
  const gameId = params.gameId?.trim();
  if (!gameId) {
    return failure("INVALID_INPUT", "ID permainan tidak valid.");
  }

  if (!Number.isInteger(params.totalRounds) || params.totalRounds < MIN_ROUNDS || params.totalRounds > MAX_ROUNDS) {
    return failure("INVALID_INPUT", `Jumlah ronde harus antara ${MIN_ROUNDS} dan ${MAX_ROUNDS}.`);
  }

  const teamAName = params.teamAName?.trim() ?? "";
  const teamBName = params.teamBName?.trim() ?? "";
  const teamError = validateTeamNames(teamAName, teamBName);
  if (teamError) return { ok: false, error: teamError };

  if (!params.firstRound || params.firstRound.roundNumber !== 1) {
    return failure("INVALID_QUESTION", "Ronde pertama harus memiliki nomor 1.");
  }

  const roundError = validateRoundSnapshot(params.firstRound, 1);
  if (roundError) return { ok: false, error: roundError };

  const state: GameState = {
    gameId,
    gameStatus: "SETUP",
    pausedFromState: null,
    totalRounds: params.totalRounds,
    currentRound: 1,
    currentRoundId: params.firstRound.roundId,
    currentQuestion: { ...params.firstRound.question },
    answers: cloneAnswers(params.firstRound.answers),
    teams: [
      { id: TEAM_A_ID, name: teamAName, score: 0 },
      { id: TEAM_B_ID, name: teamBName, score: 0 },
    ],
    activeTeamId: null,
    mainTeamId: null,
    faceOffTeamId: FACE_OFF_START_TEAM_ID,
    faceOffAnswers: [],
    roundPoints: 0,
    strikes: 0,
    revealedAnswerIds: [],
    stealStatus: "none",
    stealTeamId: null,
    roundWinnerId: null,
    roundAwarded: false,
    roundCompletionReason: null,
    pendingAnswerInput: "",
    judgeDecisions: [],
  };

  return success(state);
}

export function startGame(state: GameState): EngineResult<GameState> {
  if (state.gameStatus !== "SETUP") {
    return failure("INVALID_STATE", "Permainan hanya dapat dimulai dari fase SETUP.");
  }
  if (!canTransition(state.gameStatus, "READY")) {
    return failure("INVALID_TRANSITION", "Perpindahan state tidak diizinkan.");
  }

  return success(
    { ...state, gameStatus: "READY", pausedFromState: null },
    [{ type: "GAME_STARTED" }],
  );
}

export function startFaceOff(state: GameState): EngineResult<GameState> {
  if (state.gameStatus !== "READY") {
    return failure("INVALID_STATE", "Face off hanya dapat dimulai setelah game siap.");
  }
  if (!canTransition(state.gameStatus, "FACE_OFF")) {
    return failure("INVALID_TRANSITION", "Perpindahan state tidak diizinkan.");
  }

  return success(
    {
      ...state,
      gameStatus: "FACE_OFF",
      pausedFromState: null,
      activeTeamId: null,
      mainTeamId: null,
      faceOffTeamId: FACE_OFF_START_TEAM_ID,
      faceOffAnswers: [],
      roundPoints: 0,
      strikes: 0,
      revealedAnswerIds: [],
      stealStatus: "none",
      stealTeamId: null,
      roundWinnerId: null,
      roundAwarded: false,
      roundCompletionReason: null,
      pendingAnswerInput: "",
    },
    [{ type: "FACE_OFF_STARTED" }],
  );
}

// ---------------------------------------------------------------------------
// Answer input, matching and revealing
// ---------------------------------------------------------------------------

export function submitAnswer(state: GameState, rawInput: string): EngineResult<GameState> {
  const phaseError = validateActiveAnsweringPhase(state);
  if (phaseError) return { ok: false, error: phaseError };

  if (typeof rawInput !== "string" || rawInput.trim().length === 0) {
    return failure("INVALID_INPUT", "Jawaban wajib diisi.");
  }

  // Pending input is only kept in memory until the host confirms or rejects it.
  return success({ ...state, pendingAnswerInput: rawInput });
}

export function revealAnswer(state: GameState, answerId: string): EngineResult<GameState> {
  if (!isAnsweringStatus(state.gameStatus)) {
    return failure("INVALID_STATE", "Jawaban tidak dapat dibuka pada fase ini.");
  }

  if (state.gameStatus === "FACE_OFF") {
    const progress = getFaceOffProgress(state);
    if (progress.answeringLocked) {
      return failure(
        "FACE_OFF_LOCKED",
        "Face off sudah selesai. Lanjutkan ke Main Play atau tentukan pemenang.",
      );
    }
  }

  if (state.gameStatus === "STEAL" && state.stealStatus !== "in_progress") {
    return failure("STEAL_NOT_AVAILABLE", "Kesempatan steal tidak sedang berlangsung.");
  }

  const answer = state.answers.find((item) => item.id === answerId);
  if (!answer) {
    return failure("ANSWER_NOT_FOUND", "Jawaban tidak ditemukan pada pertanyaan ini.");
  }

  if (state.revealedAnswerIds.includes(answerId)) {
    return failure("ANSWER_ALREADY_REVEALED", "Jawaban tersebut sudah dibuka sebelumnya.");
  }

  return success(
    {
      ...state,
      revealedAnswerIds: [...state.revealedAnswerIds, answer.id],
      roundPoints: state.roundPoints + answer.points,
    },
    [{ type: "ANSWER_REVEALED", answerId: answer.id, points: answer.points }],
  );
}

function applyAcceptedAnswer(
  state: GameState,
  chosen: MatchCandidate,
  input: string,
  kind: Extract<JudgeDecisionKind, "accept" | "manual_override">,
): EngineResult<GameState> {
  const decisionState = withJudgeDecision(state, {
    kind,
    input: input.trim(),
    answerId: chosen.answerId,
    answerText: chosen.answerText,
    points: chosen.points,
    teamId: currentAnsweringTeamId(state),
  });

  if (state.gameStatus === "FACE_OFF") {
    const faceOffTeamId = state.faceOffTeamId;
    if (!isTeamId(state, faceOffTeamId)) {
      return failure("INVALID_TEAM", "Giliran face off tidak valid.");
    }

    const revealed = revealAnswer(decisionState, chosen.answerId);
    if (!revealed.ok) return revealed;

    const attempt = createFaceOffAttempt(revealed.state, faceOffTeamId!, input, chosen);
    const nextFaceOffTeamId = getOpponentTeamId(revealed.state, faceOffTeamId!);
    const nextState: GameState = {
      ...revealed.state,
      faceOffAnswers: [...revealed.state.faceOffAnswers, attempt],
      faceOffTeamId: nextFaceOffTeamId,
      pendingAnswerInput: "",
    };

    const events: EngineEvent[] = [
      ...revealed.events,
      { type: "FACE_OFF_ATTEMPT_RECORDED", teamId: faceOffTeamId!, correct: true },
    ];

    if (areAllAnswersRevealed(nextState)) {
      const progress = getFaceOffProgress(nextState);
      if (progress.leaderTeamId) {
        const completed = completeRound(nextState, progress.leaderTeamId);
        return pushEvents(completed, events);
      }
      // A perfect tie after every answer is revealed needs a manual winner.
    }

    return success(nextState, events);
  }

  if (state.gameStatus === "MAIN_PLAY") {
    const activeTeamId = requireActiveTeam(state);
    if (!activeTeamId) {
      return failure("INVALID_TEAM", "Tidak ada tim aktif pada Main Play.");
    }

    const revealed = revealAnswer(decisionState, chosen.answerId);
    if (!revealed.ok) return revealed;

    const nextState: GameState = { ...revealed.state, pendingAnswerInput: "" };
    const events = [...revealed.events];

    if (areAllAnswersRevealed(nextState)) {
      const completed = completeRound(nextState, activeTeamId);
      return pushEvents(completed, events);
    }

    return success(nextState, events);
  }

  const revealed = revealAnswer(decisionState, chosen.answerId);
  if (!revealed.ok) return revealed;

  const nextState: GameState = { ...revealed.state, pendingAnswerInput: "" };
  const resolved = completeSteal(nextState, true);
  return pushEvents(resolved, revealed.events);
}

function candidateFromAnswer(
  answer: AnswerSnapshot,
  input: string,
): MatchCandidate {
  return {
    answerId: answer.id,
    answerText: answer.answerText,
    points: answer.points,
    displayOrder: answer.displayOrder,
    matchedBy: "canonical",
    matchedKey: normalizeAnswerText(input),
  };
}

export function confirmAnswer(
  state: GameState,
  answerId?: string,
): EngineResult<GameState> {
  const phaseError = validateActiveAnsweringPhase(state);
  if (phaseError) return { ok: false, error: phaseError };

  const input = state.pendingAnswerInput;
  if (!input || input.trim().length === 0) {
    return failure("INVALID_INPUT", "Masukkan jawaban terlebih dahulu.");
  }

  const match = matchAnswer(input, state.answers, state.revealedAnswerIds);

  if (match.status === "no_match") {
    return failure(
      "ANSWER_NOT_MATCHED",
      "Jawaban tidak ditemukan. Gunakan override manual, tandai salah, atau periksa input.",
    );
  }

  if (match.status === "already_revealed") {
    return failure("ANSWER_ALREADY_REVEALED", "Jawaban tersebut sudah dibuka. Tidak ada poin tambahan.");
  }

  let chosen: MatchCandidate | undefined;
  if (answerId) {
    chosen = match.candidates.find((candidate) => candidate.answerId === answerId);
    if (!chosen) {
      return failure("ANSWER_NOT_MATCHED", "Kandidat jawaban tidak cocok dengan input.");
    }
  } else if (match.candidates.length === 1) {
    chosen = match.candidates[0];
  } else if (match.candidates.length > 1) {
    return failure("AMBIGUOUS_ANSWER", "Lebih dari satu kandidat cocok. Pilih salah satu.");
  }

  if (!chosen) {
    return failure("ANSWER_NOT_FOUND", "Kandidat jawaban tidak ditemukan.");
  }

  return applyAcceptedAnswer(state, chosen, input, "accept");
}

/**
 * Judge override: accept a participant answer that did not match aliases and
 * bind it to a canonical answer chosen by the judge.
 */
export function manualOverride(
  state: GameState,
  answerId: string,
): EngineResult<GameState> {
  const phaseError = validateActiveAnsweringPhase(state);
  if (phaseError) return { ok: false, error: phaseError };

  const input = state.pendingAnswerInput;
  if (!input || input.trim().length === 0) {
    return failure("INVALID_INPUT", "Masukkan jawaban peserta sebelum override manual.");
  }

  const match = matchAnswer(input, state.answers, state.revealedAnswerIds);
  if (match.status === "already_revealed") {
    return failure(
      "ANSWER_ALREADY_REVEALED",
      "Jawaban tersebut sudah dibuka. Minta jawaban lain atau gunakan Undo.",
    );
  }

  const answer = state.answers.find((item) => item.id === answerId);
  if (!answer) {
    return failure("ANSWER_NOT_FOUND", "Jawaban kanonik yang dipilih tidak ditemukan.");
  }
  if (state.revealedAnswerIds.includes(answer.id)) {
    return failure("ANSWER_ALREADY_REVEALED", "Jawaban kanonik tersebut sudah dibuka.");
  }

  return applyAcceptedAnswer(state, candidateFromAnswer(answer, input), input, "manual_override");
}

export function markWrongAnswer(state: GameState): EngineResult<GameState> {
  const phaseError = validateActiveAnsweringPhase(state);
  if (phaseError) return { ok: false, error: phaseError };

  const input = state.pendingAnswerInput;
  if (!input || input.trim().length === 0) {
    return failure("INVALID_INPUT", "Masukkan jawaban terlebih dahulu sebelum menandai salah.");
  }

  const match = matchAnswer(input, state.answers, state.revealedAnswerIds);
  if (match.status === "already_revealed") {
    return failure(
      "ANSWER_ALREADY_REVEALED",
      "Jawaban tersebut sudah dibuka. Minta jawaban lain atau gunakan Undo.",
    );
  }

  const rejected = withJudgeDecision(state, {
    kind: "reject",
    input: input.trim(),
    answerId: null,
    answerText: null,
    points: 0,
    teamId: currentAnsweringTeamId(state),
  });

  if (state.gameStatus === "FACE_OFF") {
    const faceOffTeamId = state.faceOffTeamId;
    if (!isTeamId(state, faceOffTeamId)) {
      return failure("INVALID_TEAM", "Giliran face off tidak valid.");
    }

    const attempt = createFaceOffAttempt(rejected, faceOffTeamId!, input, null);
    return success(
      {
        ...rejected,
        faceOffAnswers: [...rejected.faceOffAnswers, attempt],
        faceOffTeamId: otherTeamId(faceOffTeamId!),
        pendingAnswerInput: "",
      },
      [{ type: "FACE_OFF_ATTEMPT_RECORDED", teamId: faceOffTeamId!, correct: false }],
    );
  }

  if (state.gameStatus === "MAIN_PLAY") {
    return applyStrike({ ...rejected, pendingAnswerInput: "" });
  }

  // STEAL: one wrong answer ends the steal and gives the round to the main team.
  const nextState: GameState = { ...rejected, pendingAnswerInput: "" };
  return completeSteal(nextState, false);
}

// ---------------------------------------------------------------------------
// Strikes, steal and round completion
// ---------------------------------------------------------------------------

function applyStrike(state: GameState): EngineResult<GameState> {
  if (state.gameStatus !== "MAIN_PLAY") {
    return failure("INVALID_STATE", "Strike hanya dapat diberikan pada Main Play.");
  }

  const activeTeamId = requireActiveTeam(state);
  if (!activeTeamId) {
    return failure("INVALID_TEAM", "Tidak ada tim aktif pada Main Play.");
  }

  if (state.strikes >= MAX_STRIKES) {
    return failure("STRIKE_LIMIT_REACHED", "Tim sudah mencapai batas tiga strike.");
  }

  const nextStrikes = state.strikes + 1;
  const nextState: GameState = withJudgeDecision(
    {
      ...state,
      strikes: nextStrikes,
      pendingAnswerInput: "",
    },
    {
      kind: "add_strike",
      input: "",
      answerId: null,
      answerText: null,
      points: 0,
      teamId: activeTeamId,
    },
  );

  const events: EngineEvent[] = [{ type: "STRIKE_ADDED", strikes: nextStrikes }];

  if (nextStrikes >= MAX_STRIKES) {
    const steal = startStealInternal(nextState);
    return pushEvents(steal, events);
  }

  return success(nextState, events);
}

export function addStrike(state: GameState): EngineResult<GameState> {
  return applyStrike({ ...state, pendingAnswerInput: "" });
}

function startStealInternal(state: GameState): EngineResult<GameState> {
  if (state.gameStatus !== "MAIN_PLAY") {
    return failure("INVALID_STATE", "Steal hanya dapat dimulai dari Main Play.");
  }
  if (state.strikes < MAX_STRIKES) {
    return failure("STEAL_NOT_AVAILABLE", "Steal baru tersedia setelah tiga strike.");
  }

  const mainTeamId = requireActiveTeam(state);
  if (!mainTeamId) {
    return failure("INVALID_TEAM", "Tidak ada tim utama yang dapat digantikan.");
  }

  const stealTeamId = getOpponentTeamId(state, mainTeamId);
  if (!stealTeamId) {
    return failure("INVALID_TEAM", "Tim lawan tidak ditemukan.");
  }

  if (!canTransition(state.gameStatus, "STEAL")) {
    return failure("INVALID_TRANSITION", "Perpindahan state tidak diizinkan.");
  }

  return success(
    withJudgeDecision(
      {
        ...state,
        gameStatus: "STEAL",
        mainTeamId,
        stealTeamId,
        activeTeamId: stealTeamId,
        stealStatus: "in_progress",
        pendingAnswerInput: "",
      },
      {
        kind: "start_steal",
        input: "",
        answerId: null,
        answerText: null,
        points: 0,
        teamId: stealTeamId,
      },
    ),
    [{ type: "STEAL_STARTED", teamId: stealTeamId }],
  );
}

/** Public for completeness of the domain API; addStrike() invokes it automatically. */
export function startSteal(state: GameState): EngineResult<GameState> {
  return startStealInternal(state);
}

/** Public for completeness; confirmAnswer()/markWrongAnswer() resolve steals. */
export function resolveSteal(state: GameState, succeeded: boolean): EngineResult<GameState> {
  return completeSteal(state, succeeded);
}

function deriveCompletionReason(state: GameState): RoundCompletionReason {
  if (state.gameStatus === "STEAL") {
    return state.stealStatus === "won" ? "steal_success" : "steal_failed";
  }
  if (state.gameStatus === "FACE_OFF") {
    return getFaceOffProgress(state).isTie ? "manual_faceoff_winner" : "all_answers_revealed";
  }
  return "all_answers_revealed";
}

export function completeRound(
  state: GameState,
  winnerTeamId: TeamId,
): EngineResult<GameState> {
  if (!isTeamId(state, winnerTeamId)) {
    return failure("INVALID_TEAM", "Pemenang ronde tidak valid.");
  }

  if (state.gameStatus === "FACE_OFF") {
    if (!areAllAnswersRevealed(state)) {
      return failure("ROUND_NOT_COMPLETE", "Ronde belum selesai: masih ada jawaban tersisa.");
    }
    const progress = getFaceOffProgress(state);
    if (!progress.bothAttempted) {
      return failure("FACE_OFF_NOT_READY", "Kedua tim harus sudah memberikan jawaban face off.");
    }
    if (!progress.isTie && progress.leaderTeamId && winnerTeamId !== progress.leaderTeamId) {
      return failure(
        "MANUAL_OVERRIDE_NOT_ALLOWED",
        "Tim dengan jawaban tertinggi harus menjadi tim utama.",
      );
    }
  } else if (state.gameStatus === "MAIN_PLAY") {
    if (!areAllAnswersRevealed(state)) {
      return failure("ROUND_NOT_COMPLETE", "Ronde belum selesai: masih ada jawaban tersisa.");
    }
    const mainTeamId = requireActiveTeam(state);
    if (!mainTeamId || winnerTeamId !== mainTeamId) {
      return failure("INVALID_TEAM", "Tim utama harus memenangkan ronde yang semua jawabannya terbuka.");
    }
  } else if (state.gameStatus === "STEAL") {
    if (state.stealStatus !== "won" && state.stealStatus !== "lost") {
      return failure("ROUND_NOT_COMPLETE", "Kesempatan steal belum diselesaikan.");
    }
    const expectedWinner = state.stealStatus === "won" ? state.stealTeamId : state.mainTeamId;
    if (!expectedWinner || winnerTeamId !== expectedWinner) {
      return failure("INVALID_TEAM", "Pemenang tidak sesuai dengan hasil steal.");
    }
  } else {
    return failure("INVALID_STATE", "Ronde tidak dapat diselesaikan pada fase ini.");
  }

  if (!canTransition(state.gameStatus, "ROUND_COMPLETED")) {
    return failure("INVALID_TRANSITION", "Perpindahan state tidak diizinkan.");
  }

  const reason = deriveCompletionReason(state);
  const roundPoints = calculateRoundPoints(state);

  return success(
    {
      ...state,
      gameStatus: "ROUND_COMPLETED",
      pausedFromState: null,
      activeTeamId: winnerTeamId,
      roundWinnerId: winnerTeamId,
      roundAwarded: false,
      roundCompletionReason: reason,
      roundPoints,
      pendingAnswerInput: "",
    },
    [{ type: "ROUND_COMPLETED", winnerTeamId, reason }],
  );
}

export function awardRoundPoints(state: GameState): EngineResult<GameState> {
  if (state.gameStatus !== "ROUND_COMPLETED") {
    return failure("INVALID_STATE", "Poin hanya dapat dibagikan setelah ronde selesai.");
  }
  if (!state.roundWinnerId || !isTeamId(state, state.roundWinnerId)) {
    return failure("INVALID_TEAM", "Pemenang ronde belum ditentukan.");
  }
  if (state.roundAwarded) {
    return failure("ROUND_ALREADY_AWARDED", "Poin ronde ini sudah pernah dibagikan.");
  }

  const points = calculateRoundPoints(state);
  const teams = addPointsToTeam(state, state.roundWinnerId, points);

  return success(
    withJudgeDecision(
      {
        ...state,
        teams,
        roundPoints: points,
        roundAwarded: true,
        pendingAnswerInput: "",
      },
      {
        kind: "award_round",
        input: "",
        answerId: null,
        answerText: null,
        points,
        teamId: state.roundWinnerId,
      },
    ),
    [{ type: "ROUND_POINTS_AWARDED", teamId: state.roundWinnerId, points }],
  );
}

export function nextRound(
  state: GameState,
  nextRoundSnapshot?: RoundSnapshot,
): EngineResult<GameState> {
  if (state.gameStatus !== "ROUND_COMPLETED") {
    return failure("INVALID_STATE", "Ronde berikutnya hanya dapat dimulai setelah ronde selesai.");
  }
  if (!state.roundAwarded) {
    return failure("ROUND_NOT_AWARDED", "Konfirmasi dan bagikan poin ronde sebelum melanjutkan.");
  }

  if (state.currentRound >= state.totalRounds) {
    return finishGame(state);
  }

  if (!canTransition(state.gameStatus, "FACE_OFF")) {
    return failure("INVALID_TRANSITION", "Perpindahan state tidak diizinkan.");
  }

  const expectedNumber = state.currentRound + 1;
  const snapshotError = validateRoundSnapshot(nextRoundSnapshot, expectedNumber);
  if (snapshotError) return { ok: false, error: snapshotError };

  const snapshot = nextRoundSnapshot!;

  return success(
    {
      ...state,
      gameStatus: "FACE_OFF",
      pausedFromState: null,
      currentRound: expectedNumber,
      currentRoundId: snapshot.roundId,
      currentQuestion: { ...snapshot.question },
      answers: cloneAnswers(snapshot.answers),
      activeTeamId: null,
      mainTeamId: null,
      faceOffTeamId: FACE_OFF_START_TEAM_ID,
      faceOffAnswers: [],
      roundPoints: 0,
      strikes: 0,
      revealedAnswerIds: [],
      stealStatus: "none",
      stealTeamId: null,
      roundWinnerId: null,
      roundAwarded: false,
      roundCompletionReason: null,
      pendingAnswerInput: "",
    },
    [{ type: "ROUND_STARTED", roundNumber: expectedNumber }],
  );
}

export function finishGame(state: GameState): EngineResult<GameState> {
  if (state.gameStatus !== "ROUND_COMPLETED") {
    return failure("INVALID_STATE", "Game hanya dapat diselesaikan setelah ronde terakhir selesai.");
  }
  if (!state.roundAwarded) {
    return failure("ROUND_NOT_AWARDED", "Poin ronde terakhir belum dibagikan.");
  }
  if (state.currentRound < state.totalRounds) {
    return failure("ROUND_NOT_FINAL", "Masih ada ronde yang belum dimainkan.");
  }
  if (!canTransition(state.gameStatus, "GAME_COMPLETED")) {
    return failure("INVALID_TRANSITION", "Perpindahan state tidak diizinkan.");
  }

  return success(
    {
      ...state,
      gameStatus: "GAME_COMPLETED",
      pausedFromState: null,
      pendingAnswerInput: "",
    },
    [{ type: "GAME_COMPLETED" }],
  );
}

export function switchTeam(state: GameState): EngineResult<GameState> {
  if (state.gameStatus !== "MAIN_PLAY") {
    return failure("INVALID_STATE", "Giliran tim hanya dapat diubah selama Main Play.");
  }

  const activeTeamId = requireActiveTeam(state);
  if (!activeTeamId) {
    return failure("INVALID_TEAM", "Tidak ada tim aktif pada Main Play.");
  }

  const opponent = getOpponentTeamId(state, activeTeamId);
  if (!opponent) {
    return failure("INVALID_TEAM", "Tim lawan tidak ditemukan.");
  }

  return success(
    withJudgeDecision(
      {
        ...state,
        activeTeamId: opponent,
        mainTeamId: opponent,
        pendingAnswerInput: "",
      },
      {
        kind: "switch_team",
        input: "",
        answerId: null,
        answerText: null,
        points: 0,
        teamId: opponent,
      },
    ),
    [{ type: "TEAM_SWITCHED", teamId: opponent }],
  );
}

// ---------------------------------------------------------------------------
// Face-off to main play
// ---------------------------------------------------------------------------

export function startMainPlay(
  state: GameState,
  manualTeamId?: TeamId,
): EngineResult<GameState> {
  if (state.gameStatus !== "FACE_OFF") {
    return failure("INVALID_STATE", "Main Play hanya dapat dimulai dari Face Off.");
  }

  const progress = getFaceOffProgress(state);
  if (!progress.readyForMainPlay) {
    return failure("FACE_OFF_NOT_READY", "Kedua tim harus sudah memberikan jawaban face off.");
  }

  if (manualTeamId !== undefined && !isTeamId(state, manualTeamId)) {
    return failure("INVALID_TEAM", "Tim yang dipilih tidak valid.");
  }

  if (progress.allAnswersRevealed) {
    if (progress.isTie) {
      if (!manualTeamId) {
        return failure(
          "TIE_REQUIRES_MANUAL_TEAM",
          "Face off seri dan semua jawaban sudah terbuka. Pilih pemenang secara manual.",
        );
      }
      return completeRound(state, manualTeamId);
    }

    if (!progress.leaderTeamId) {
      return failure("FACE_OFF_NOT_READY", "Belum ada tim unggulan pada face off.");
    }
    return completeRound(state, progress.leaderTeamId);
  }

  let mainTeamId: TeamId;
  if (progress.isTie) {
    if (!manualTeamId) {
      return failure(
        "TIE_REQUIRES_MANUAL_TEAM",
        "Face off seri. Pilih tim utama secara manual atau minta jawaban tambahan.",
      );
    }
    mainTeamId = manualTeamId;
  } else {
    if (!progress.leaderTeamId) {
      return failure("FACE_OFF_NOT_READY", "Belum ada tim unggulan pada face off.");
    }
    if (manualTeamId && manualTeamId !== progress.leaderTeamId) {
      return failure(
        "MANUAL_OVERRIDE_NOT_ALLOWED",
        "Tim dengan jawaban tertinggi harus mendapatkan giliran Main Play.",
      );
    }
    mainTeamId = progress.leaderTeamId;
  }

  if (!canTransition(state.gameStatus, "MAIN_PLAY")) {
    return failure("INVALID_TRANSITION", "Perpindahan state tidak diizinkan.");
  }

  return success(
    withJudgeDecision(
      {
        ...state,
        gameStatus: "MAIN_PLAY",
        activeTeamId: mainTeamId,
        mainTeamId,
        stealStatus: "none",
        stealTeamId: null,
        strikes: 0,
        pendingAnswerInput: "",
      },
      {
        kind: "start_main_play",
        input: "",
        answerId: null,
        answerText: null,
        points: 0,
        teamId: mainTeamId,
      },
    ),
    [{ type: "MAIN_PLAY_STARTED", teamId: mainTeamId }],
  );
}

// ---------------------------------------------------------------------------
// Pause / resume
// ---------------------------------------------------------------------------

export function pauseGame(state: GameState): EngineResult<GameState> {
  if (!canPause(state.gameStatus)) {
    return failure("INVALID_STATE", "Permainan tidak dapat dijeda pada fase ini.");
  }

  return success(
    {
      ...state,
      pausedFromState: state.gameStatus,
      gameStatus: "PAUSED",
    },
    [{ type: "GAME_PAUSED" }],
  );
}

export function resumeGame(state: GameState): EngineResult<GameState> {
  if (state.gameStatus !== "PAUSED" || !state.pausedFromState) {
    return failure("INVALID_STATE", "Permainan tidak sedang dijeda.");
  }
  if (state.pausedFromState === "PAUSED") {
    return failure("INVALID_STATE", "State asal permainan tidak valid.");
  }

  return success(
    {
      ...state,
      gameStatus: state.pausedFromState,
      pausedFromState: null,
    },
    [{ type: "GAME_RESUMED" }],
  );
}

// ---------------------------------------------------------------------------
// Undo
// ---------------------------------------------------------------------------

/**
 * Restores a snapshot captured before the last persisted action. The store and
 * repository are responsible for loading the correct snapshot and deleting the
 * action row atomically. This function validates the snapshot before use.
 */
export function undoLastAction(
  currentState: GameState,
  previousState: GameState,
): EngineResult<GameState> {
  if (!previousState || previousState.gameId !== currentState.gameId) {
    return failure("UNKNOWN_ACTION", "Snapshot undo tidak cocok dengan permainan ini.");
  }

  const parsed = parseGameState(previousState);
  if (!parsed) {
    return failure("INVALID_STATE", "Snapshot undo rusak dan tidak dapat dipulihkan.");
  }

  if (parsed.gameStatus === "PAUSED") {
    return failure("INVALID_STATE", "Tidak dapat melakukan undo saat permainan dijeda.");
  }

  return success(parsed, []);
}

export { matchAnswer, calculateRoundPoints };
export function getTeamById(state: GameState, teamId: TeamId) {
  return getTeam(state, teamId);
}

export function getCurrentRoundPoints(state: GameState): number {
  return calculateRevealedPoints(state);
}

export function getRoundWinner(state: GameState) {
  return getTeam(state, state.roundWinnerId);
}

export const __testing = {
  validateRoundSnapshot,
  calculateRoundPoints,
};
