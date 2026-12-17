import {
  findAnswerById,
  matchAnswer,
  normalizeAnswerText,
} from "@/engine/answer-matcher";
import { createId } from "@/lib/id";
import type {
  AnswerSnapshot,
  CompetitionEngineEvent,
  CompetitionEngineResult,
  CompetitionGameState,
  CompetitionTeam,
  CompetitionTeamMember,
  GameQuestion,
  MemberAnswerState,
  TeamId,
  TeamQuestionState,
  TieBreakerAnswerState,
  TieBreakerState,
  ValidationStatus,
} from "@/types";

import {
  COMPETITION_ANSWERS_REQUIRED,
  MAX_MEMBERS,
  MAX_QUESTIONS_PER_TEAM,
  MAX_TEAMS,
  MIN_MEMBERS,
  MIN_QUESTIONS_PER_TEAM,
  MIN_TEAMS,
} from "./game-rules";
import { calculateQuestionScore, detectTopScoreTie } from "./scoring";
import { canPauseCompetition, canTransition } from "./state-machine";

function success(
  state: CompetitionGameState,
  events: CompetitionEngineEvent[] = [],
): CompetitionEngineResult {
  return { ok: true, state, events };
}

function failure(
  code: import("@/types").CompetitionEngineErrorCode,
  message: string,
): CompetitionEngineResult {
  return { ok: false, error: { code, message } };
}

function touch(
  state: CompetitionGameState,
  patch: Partial<CompetitionGameState>,
): CompetitionGameState {
  return { ...state, ...patch, updatedAt: Date.now() };
}

function cloneAnswers(answers: AnswerSnapshot[]): AnswerSnapshot[] {
  return answers.map((answer) => ({ ...answer, aliases: [...answer.aliases] }));
}

function sortedTeams(teams: CompetitionTeam[]): CompetitionTeam[] {
  return [...teams].sort((a, b) => a.teamOrder - b.teamOrder);
}

function sortedMembers(members: CompetitionTeamMember[]): CompetitionTeamMember[] {
  return [...members].sort((a, b) => a.memberOrder - b.memberOrder);
}

function getTeam(state: CompetitionGameState, teamId: TeamId): CompetitionTeam | undefined {
  return state.teams.find((team) => team.id === teamId);
}

function getTeamQuestion(
  state: CompetitionGameState,
  teamQuestionId: string,
): TeamQuestionState | undefined {
  return state.teamQuestions.find((question) => question.id === teamQuestionId);
}

function getActiveTeamQuestion(state: CompetitionGameState): TeamQuestionState | undefined {
  if (!state.activeTeamQuestionId) return undefined;
  return getTeamQuestion(state, state.activeTeamQuestionId);
}

function memberAnswersForQuestion(
  state: CompetitionGameState,
  teamQuestionId: string,
): MemberAnswerState[] {
  return state.memberAnswers.filter((answer) => answer.teamQuestionId === teamQuestionId);
}

function acceptedCanonicalIds(answers: MemberAnswerState[]): Set<string> {
  const ids = new Set<string>();
  for (const answer of answers) {
    if (answer.validationStatus === "ACCEPTED" && answer.matchedAnswerId) {
      ids.add(answer.matchedAnswerId);
    }
  }
  return ids;
}

function claimedCanonicalIds(
  answers: MemberAnswerState[],
): string[] {
  return [...acceptedCanonicalIds(answers)];
}

function allMembersAnswered(
  state: CompetitionGameState,
  teamQuestion: TeamQuestionState,
): boolean {
  const team = getTeam(state, teamQuestion.teamId);
  if (!team) return false;
  const answers = memberAnswersForQuestion(state, teamQuestion.id);
  return team.members.every((member) =>
    answers.some((answer) => answer.memberId === member.id),
  );
}

function allMembersValidated(
  answers: MemberAnswerState[],
  members: CompetitionTeamMember[],
): boolean {
  return members.every((member) => {
    const answer = answers.find((item) => item.memberId === member.id);
    return answer && answer.validationStatus !== "PENDING";
  });
}

function validateAnswerSnapshots(answers: AnswerSnapshot[]): string | null {
  if (answers.length !== COMPETITION_ANSWERS_REQUIRED) {
    return `Setiap pertanyaan kompetisi harus memiliki tepat ${COMPETITION_ANSWERS_REQUIRED} jawaban.`;
  }
  const ids = new Set<string>();
  for (const answer of answers) {
    if (!answer?.id || !answer.answerText?.trim()) {
      return "Ada jawaban yang tidak valid.";
    }
    if (ids.has(answer.id)) {
      return "ID jawaban duplikat dalam satu pertanyaan.";
    }
    ids.add(answer.id);
  }
  return null;
}

function updateTeamQuestion(
  state: CompetitionGameState,
  teamQuestionId: string,
  patch: Partial<TeamQuestionState>,
): CompetitionGameState {
  return touch(state, {
    teamQuestions: state.teamQuestions.map((question) =>
      question.id === teamQuestionId ? { ...question, ...patch } : question,
    ),
  });
}

function updateTeams(
  state: CompetitionGameState,
  teamId: TeamId,
  patch: Partial<CompetitionTeam>,
): CompetitionGameState {
  return touch(state, {
    teams: state.teams.map((team) => (team.id === teamId ? { ...team, ...patch } : team)),
  });
}

function transition(
  state: CompetitionGameState,
  to: CompetitionGameState["gameStatus"],
): CompetitionEngineResult {
  if (!canTransition(state.gameStatus, to)) {
    return failure(
      "INVALID_TRANSITION",
      `Transisi dari ${state.gameStatus} ke ${to} tidak diizinkan.`,
    );
  }
  return success(touch(state, { gameStatus: to }));
}

function roundQuestionsForTeam(
  state: CompetitionGameState,
  teamId: TeamId,
): TeamQuestionState[] {
  return state.teamQuestions
    .filter(
      (question) =>
        question.gameRoundId === state.currentRoundId && question.teamId === teamId,
    )
    .sort((a, b) => a.questionOrder - b.questionOrder);
}

function firstPendingTeamQuestion(state: CompetitionGameState): TeamQuestionState | undefined {
  for (const team of sortedTeams(state.teams)) {
    const pending = roundQuestionsForTeam(state, team.id).find(
      (question) => question.status === "pending",
    );
    if (pending) return pending;
  }
  return undefined;
}

function startCollectingForQuestion(
  state: CompetitionGameState,
  teamQuestion: TeamQuestionState,
): CompetitionEngineResult {
  const team = getTeam(state, teamQuestion.teamId);
  if (!team) {
    return failure("INVALID_TEAM", "Tim tidak ditemukan.");
  }
  const firstMember = sortedMembers(team.members)[0];
  if (!firstMember) {
    return failure("INVALID_MEMBER", "Tim tidak memiliki anggota.");
  }

  let next = updateTeamQuestion(state, teamQuestion.id, { status: "collecting" });
  next = touch(next, {
    activeTeamQuestionId: teamQuestion.id,
    activeMemberId: firstMember.id,
    pendingAnswerInput: "",
  });

  const moved = transition(next, "COLLECTING_ANSWERS");
  if (!moved.ok) return moved;

  return success(moved.state, [
    { type: "TEAM_CHANGED", teamId: teamQuestion.teamId },
    { type: "QUESTION_CHANGED", teamQuestionId: teamQuestion.id },
  ]);
}

export interface CreateCompetitionGameParams {
  gameId: string;
  name: string;
  allowDuplicateQuestions: boolean;
  teams: Array<{
    id: TeamId;
    teamName: string;
    teamOrder: number;
    members: Array<{
      id: string;
      memberName: string;
      memberOrder: number;
    }>;
  }>;
}

export function createCompetitionGame(
  params: CreateCompetitionGameParams,
): CompetitionEngineResult {
  const name = params.name?.trim();
  if (!name) {
    return failure("INVALID_INPUT", "Nama acara wajib diisi.");
  }
  if (!params.gameId?.trim()) {
    return failure("INVALID_INPUT", "ID permainan tidak valid.");
  }
  if (
    params.teams.length < MIN_TEAMS ||
    params.teams.length > MAX_TEAMS
  ) {
    return failure(
      "INVALID_TEAM",
      `Jumlah tim harus antara ${MIN_TEAMS} dan ${MAX_TEAMS}.`,
    );
  }

  const teamIds = new Set<string>();
  const memberIds = new Set<string>();
  const teams: CompetitionTeam[] = [];

  for (const input of params.teams) {
    if (!input.id || teamIds.has(input.id)) {
      return failure("INVALID_TEAM", "ID tim tidak valid atau duplikat.");
    }
    teamIds.add(input.id);

    const teamName = input.teamName?.trim();
    if (!teamName) {
      return failure("INVALID_TEAM", "Nama tim wajib diisi.");
    }

    if (
      input.members.length < MIN_MEMBERS ||
      input.members.length > MAX_MEMBERS
    ) {
      return failure(
        "INVALID_MEMBER",
        `Setiap tim harus memiliki ${MIN_MEMBERS}–${MAX_MEMBERS} anggota.`,
      );
    }

    const members: CompetitionTeamMember[] = [];
    for (const member of input.members) {
      if (!member.id || memberIds.has(member.id)) {
        return failure("INVALID_MEMBER", "ID anggota tidak valid atau duplikat.");
      }
      memberIds.add(member.id);
      const memberName = member.memberName?.trim();
      if (!memberName) {
        return failure("INVALID_MEMBER", "Nama anggota wajib diisi.");
      }
      members.push({
        id: member.id,
        teamId: input.id,
        memberName,
        memberOrder: member.memberOrder,
      });
    }

    teams.push({
      id: input.id,
      gameId: params.gameId,
      teamName,
      teamOrder: input.teamOrder,
      totalScore: 0,
      members,
    });
  }

  const now = Date.now();
  const roundId = createId("round");

  const state: CompetitionGameState = {
    mode: "competition",
    gameId: params.gameId,
    name,
    gameStatus: "SETUP",
    pausedFromState: null,
    currentRoundId: roundId,
    currentRoundNumber: 1,
    allowDuplicateQuestions: params.allowDuplicateQuestions,
    teams: sortedTeams(teams),
    teamQuestions: [],
    memberAnswers: [],
    activeTeamQuestionId: null,
    activeMemberId: null,
    pendingAnswerInput: "",
    tieBreakers: [],
    activeTieBreakerId: null,
    qualifiedTeamIds: [],
    createdAt: now,
    updatedAt: now,
  };

  return success(state);
}

export interface TeamQuestionAssignment {
  questionSnapshot: GameQuestion;
  answerSnapshots: AnswerSnapshot[];
}

export interface AssignTeamQuestionsInput {
  teamId: TeamId;
  questions: TeamQuestionAssignment[];
}

export function assignTeamQuestions(
  state: CompetitionGameState,
  assignments: AssignTeamQuestionsInput[],
): CompetitionEngineResult {
  if (state.gameStatus !== "SETUP" && state.gameStatus !== "READY") {
    return failure("INVALID_STATE", "Penugasan hanya dapat dilakukan saat setup.");
  }

  const assignmentByTeam = new Map(assignments.map((item) => [item.teamId, item]));
  if (assignmentByTeam.size !== state.teams.length) {
    return failure("INVALID_TEAM", "Setiap tim harus memiliki penugasan pertanyaan.");
  }

  if (!state.allowDuplicateQuestions) {
    const seen = new Set<string>();
    for (const assignment of assignments) {
      for (const question of assignment.questions) {
        const qid = question.questionSnapshot.id;
        if (seen.has(qid)) {
          return failure(
            "INVALID_QUESTION",
            "Pertanyaan yang sama tidak boleh dipakai lebih dari sekali.",
          );
        }
        seen.add(qid);
      }
    }
  }

  const assignedQuestions: TeamQuestionState[] = [];

  for (const team of sortedTeams(state.teams)) {
    const assignment = assignmentByTeam.get(team.id);
    if (!assignment) {
      return failure("INVALID_TEAM", `Penugasan untuk tim ${team.teamName} tidak ditemukan.`);
    }
    if (
      assignment.questions.length < MIN_QUESTIONS_PER_TEAM ||
      assignment.questions.length > MAX_QUESTIONS_PER_TEAM
    ) {
      return failure(
        "INVALID_QUESTION",
        `Tim ${team.teamName} harus memiliki ${MIN_QUESTIONS_PER_TEAM}–${MAX_QUESTIONS_PER_TEAM} pertanyaan.`,
      );
    }

    for (const [index, item] of assignment.questions.entries()) {
      const answerError = validateAnswerSnapshots(item.answerSnapshots);
      if (answerError) {
        return failure("INVALID_ANSWER", answerError);
      }

      assignedQuestions.push({
        id: createId("tq"),
        gameRoundId: state.currentRoundId,
        teamId: team.id,
        questionSnapshot: { ...item.questionSnapshot },
        answerSnapshots: cloneAnswers(item.answerSnapshots),
        questionOrder: index + 1,
        status: "pending",
        totalPoints: 0,
        scoreSavedAt: null,
        answersRevealed: false,
      });
    }
  }

  const existingOtherRounds = state.teamQuestions.filter(
    (question) => question.gameRoundId !== state.currentRoundId,
  );

  let next = touch(state, {
    teamQuestions: [...existingOtherRounds, ...assignedQuestions],
  });

  if (next.gameStatus === "SETUP") {
    const toReady = transition(next, "READY");
    if (!toReady.ok) return toReady;
    next = toReady.state;
  }

  return success(next);
}

export function startCompetition(state: CompetitionGameState): CompetitionEngineResult {
  if (state.gameStatus !== "SETUP" && state.gameStatus !== "READY") {
    return failure("INVALID_STATE", "Permainan belum siap dimulai.");
  }

  const firstQuestion = firstPendingTeamQuestion(state);
  if (!firstQuestion) {
    return failure("INVALID_QUESTION", "Belum ada pertanyaan yang ditugaskan.");
  }

  if (state.gameStatus === "SETUP") {
    const toReady = transition(state, "READY");
    if (!toReady.ok) return toReady;
    state = toReady.state;
  }

  const started = startCollectingForQuestion(state, firstQuestion);
  if (!started.ok) return started;

  return success(started.state, [{ type: "GAME_STARTED" }, ...started.events]);
}

export function submitMemberAnswer(
  state: CompetitionGameState,
  text: string,
): CompetitionEngineResult {
  if (state.gameStatus !== "COLLECTING_ANSWERS") {
    return failure("INVALID_STATE", "Tidak sedang mengumpulkan jawaban.");
  }

  const teamQuestion = getActiveTeamQuestion(state);
  if (!teamQuestion) {
    return failure("INVALID_QUESTION", "Pertanyaan aktif tidak ditemukan.");
  }

  if (!state.activeMemberId) {
    return failure("INVALID_STATE", "Tidak ada anggota yang diharapkan menjawab.");
  }

  const submitted = text?.trim();
  if (!submitted) {
    return failure("INVALID_INPUT", "Jawaban tidak boleh kosong.");
  }

  const team = getTeam(state, teamQuestion.teamId);
  if (!team) {
    return failure("INVALID_TEAM", "Tim tidak ditemukan.");
  }

  const existing = memberAnswersForQuestion(state, teamQuestion.id);
  if (existing.some((answer) => answer.memberId === state.activeMemberId)) {
    return failure("ANSWER_ALREADY_SUBMITTED", "Anggota ini sudah mengirim jawaban.");
  }

  const members = sortedMembers(team.members);
  const memberIndex = members.findIndex((member) => member.id === state.activeMemberId);
  if (memberIndex < 0) {
    return failure("INVALID_MEMBER", "Anggota aktif tidak valid.");
  }

  const answer: MemberAnswerState = {
    id: createId("ma"),
    teamQuestionId: teamQuestion.id,
    memberId: state.activeMemberId,
    submittedAnswer: submitted,
    matchedAnswerId: null,
    matchedAnswerText: null,
    awardedPoints: 0,
    validationStatus: "PENDING",
    answerOrder: existing.length + 1,
    submittedAt: Date.now(),
    validatedAt: null,
  };

  let next = touch(state, {
    memberAnswers: [...state.memberAnswers, answer],
    pendingAnswerInput: "",
  });

  const nextMember = members[memberIndex + 1];
  next = touch(next, { activeMemberId: nextMember?.id ?? null });

  return success(next, [
    {
      type: "MEMBER_ANSWER_SUBMITTED",
      memberId: answer.memberId,
      answerId: answer.id,
    },
  ]);
}

export function editMemberAnswer(
  state: CompetitionGameState,
  answerId: string,
  text: string,
): CompetitionEngineResult {
  const edited = text?.trim();
  if (!edited) {
    return failure("INVALID_INPUT", "Jawaban tidak boleh kosong.");
  }

  const answer = state.memberAnswers.find((item) => item.id === answerId);
  if (!answer) {
    return failure("ANSWER_NOT_FOUND", "Jawaban tidak ditemukan.");
  }
  if (answer.validationStatus !== "PENDING") {
    return failure("ANSWER_ALREADY_VALIDATED", "Jawaban sudah divalidasi.");
  }
  if (state.gameStatus !== "COLLECTING_ANSWERS") {
    return failure("INVALID_STATE", "Jawaban hanya dapat diedit sebelum validasi.");
  }
  if (state.activeTeamQuestionId !== answer.teamQuestionId) {
    return failure("INVALID_QUESTION", "Jawaban bukan untuk pertanyaan aktif.");
  }

  const next = touch(state, {
    memberAnswers: state.memberAnswers.map((item) =>
      item.id === answerId ? { ...item, submittedAnswer: edited } : item,
    ),
  });

  return success(next);
}

export function startValidation(state: CompetitionGameState): CompetitionEngineResult {
  if (state.gameStatus !== "COLLECTING_ANSWERS") {
    return failure("INVALID_STATE", "Validasi belum dapat dimulai.");
  }

  const teamQuestion = getActiveTeamQuestion(state);
  if (!teamQuestion) {
    return failure("INVALID_QUESTION", "Pertanyaan aktif tidak ditemukan.");
  }

  if (!allMembersAnswered(state, teamQuestion)) {
    return failure("NOT_ALL_ANSWERED", "Belum semua anggota menjawab.");
  }

  let next = updateTeamQuestion(state, teamQuestion.id, { status: "validating" });
  const moved = transition(next, "VALIDATING");
  if (!moved.ok) return moved;
  next = moved.state;

  return success(touch(next, { activeMemberId: null }));
}

function applyMemberValidation(
  state: CompetitionGameState,
  memberAnswerId: string,
  matchedAnswerId: string | null,
  status: ValidationStatus,
  points: number,
  matchedAnswerText: string | null,
): CompetitionEngineResult {
  const memberAnswer = state.memberAnswers.find((item) => item.id === memberAnswerId);
  if (!memberAnswer) {
    return failure("ANSWER_NOT_FOUND", "Jawaban tidak ditemukan.");
  }
  if (state.gameStatus !== "VALIDATING") {
    return failure("INVALID_STATE", "Tidak dalam fase validasi.");
  }
  if (memberAnswer.validationStatus !== "PENDING") {
    return failure("ANSWER_ALREADY_VALIDATED", "Jawaban sudah divalidasi.");
  }

  const teamQuestion = getTeamQuestion(state, memberAnswer.teamQuestionId);
  if (!teamQuestion || teamQuestion.id !== state.activeTeamQuestionId) {
    return failure("INVALID_QUESTION", "Pertanyaan tidak aktif.");
  }

  const updated: MemberAnswerState = {
    ...memberAnswer,
    validationStatus: status,
    matchedAnswerId,
    matchedAnswerText,
    awardedPoints: points,
    validatedAt: Date.now(),
  };

  const next = touch(state, {
    memberAnswers: state.memberAnswers.map((item) =>
      item.id === memberAnswerId ? updated : item,
    ),
  });

  const events: CompetitionEngineEvent[] = [];
  if (status === "ACCEPTED") {
    events.push({ type: "ANSWER_ACCEPTED", answerId: memberAnswerId, points });
  } else if (status === "REJECTED") {
    events.push({ type: "ANSWER_REJECTED", answerId: memberAnswerId });
  }

  return success(next, events);
}

export function acceptAnswer(
  state: CompetitionGameState,
  memberAnswerId: string,
  matchedAnswerId: string,
): CompetitionEngineResult {
  const memberAnswer = state.memberAnswers.find((item) => item.id === memberAnswerId);
  if (!memberAnswer) {
    return failure("ANSWER_NOT_FOUND", "Jawaban tidak ditemukan.");
  }

  const teamQuestion = getTeamQuestion(state, memberAnswer.teamQuestionId);
  if (!teamQuestion) {
    return failure("INVALID_QUESTION", "Pertanyaan tidak ditemukan.");
  }

  const snapshot = findAnswerById(teamQuestion.answerSnapshots, matchedAnswerId);
  if (!snapshot) {
    return failure("INVALID_ANSWER", "Kunci jawaban tidak ditemukan.");
  }

  const answers = memberAnswersForQuestion(state, teamQuestion.id);
  const claimed = acceptedCanonicalIds(answers);

  if (claimed.has(matchedAnswerId)) {
    return applyMemberValidation(
      state,
      memberAnswerId,
      matchedAnswerId,
      "DUPLICATE",
      0,
      snapshot.answerText,
    );
  }

  const match = matchAnswer(
    memberAnswer.submittedAnswer,
    teamQuestion.answerSnapshots,
    claimedCanonicalIds(answers),
  );

  const isExact =
    match.status === "match" &&
    match.candidates.some((candidate) => candidate.answerId === matchedAnswerId);

  if (!isExact) {
    return failure(
      "INVALID_ANSWER",
      "Jawaban tidak cocok dengan kunci yang dipilih.",
    );
  }

  return applyMemberValidation(
    state,
    memberAnswerId,
    matchedAnswerId,
    "ACCEPTED",
    snapshot.points,
    snapshot.answerText,
  );
}

export function rejectAnswer(
  state: CompetitionGameState,
  memberAnswerId: string,
): CompetitionEngineResult {
  return applyMemberValidation(state, memberAnswerId, null, "REJECTED", 0, null);
}

export function manualOverride(
  state: CompetitionGameState,
  memberAnswerId: string,
  matchedAnswerId: string,
): CompetitionEngineResult {
  const memberAnswer = state.memberAnswers.find((item) => item.id === memberAnswerId);
  if (!memberAnswer) {
    return failure("ANSWER_NOT_FOUND", "Jawaban tidak ditemukan.");
  }

  const teamQuestion = getTeamQuestion(state, memberAnswer.teamQuestionId);
  if (!teamQuestion) {
    return failure("INVALID_QUESTION", "Pertanyaan tidak ditemukan.");
  }

  const snapshot = findAnswerById(teamQuestion.answerSnapshots, matchedAnswerId);
  if (!snapshot) {
    return failure("INVALID_ANSWER", "Kunci jawaban tidak ditemukan.");
  }

  const answers = memberAnswersForQuestion(state, teamQuestion.id);
  if (acceptedCanonicalIds(answers).has(matchedAnswerId)) {
    return applyMemberValidation(
      state,
      memberAnswerId,
      matchedAnswerId,
      "DUPLICATE",
      0,
      snapshot.answerText,
    );
  }

  return applyMemberValidation(
    state,
    memberAnswerId,
    matchedAnswerId,
    "ACCEPTED",
    snapshot.points,
    snapshot.answerText,
  );
}

export function revealAnswers(state: CompetitionGameState): CompetitionEngineResult {
  if (state.gameStatus !== "VALIDATING") {
    return failure("INVALID_STATE", "Jawaban belum siap dibuka.");
  }

  const teamQuestion = getActiveTeamQuestion(state);
  if (!teamQuestion) {
    return failure("INVALID_QUESTION", "Pertanyaan aktif tidak ditemukan.");
  }

  const team = getTeam(state, teamQuestion.teamId);
  if (!team) {
    return failure("INVALID_TEAM", "Tim tidak ditemukan.");
  }

  const answers = memberAnswersForQuestion(state, teamQuestion.id);
  if (!allMembersValidated(answers, team.members)) {
    return failure("NOT_ALL_VALIDATED", "Belum semua jawaban divalidasi.");
  }

  let next = updateTeamQuestion(state, teamQuestion.id, {
    status: "revealed",
    answersRevealed: true,
  });
  const moved = transition(next, "REVEAL");
  if (!moved.ok) return moved;
  next = moved.state;

  return success(next, [
    { type: "ANSWERS_REVEALED", teamQuestionId: teamQuestion.id },
  ]);
}

export function saveQuestionScore(state: CompetitionGameState): CompetitionEngineResult {
  const teamQuestion = getActiveTeamQuestion(state);
  if (!teamQuestion) {
    return failure("INVALID_QUESTION", "Pertanyaan aktif tidak ditemukan.");
  }
  if (teamQuestion.scoreSavedAt !== null) {
    return failure("SCORE_ALREADY_SAVED", "Skor pertanyaan ini sudah disimpan.");
  }

  if (state.gameStatus !== "REVEAL") {
    return failure("INVALID_STATE", "Skor belum dapat disimpan.");
  }

  const answers = memberAnswersForQuestion(state, teamQuestion.id);
  const points = calculateQuestionScore(answers);
  const now = Date.now();

  let next = updateTeamQuestion(state, teamQuestion.id, {
    totalPoints: points,
    scoreSavedAt: now,
    status: "scored",
  });
  next = updateTeams(next, teamQuestion.teamId, {
    totalScore: (getTeam(next, teamQuestion.teamId)?.totalScore ?? 0) + points,
  });

  const moved = transition(next, "QUESTION_SCORED");
  if (!moved.ok) return moved;

  return success(moved.state, [
    { type: "SCORE_SAVED", teamQuestionId: teamQuestion.id, points },
  ]);
}

function findNextTeamQuestion(
  state: CompetitionGameState,
  current: TeamQuestionState,
): TeamQuestionState | undefined {
  const sameTeam = roundQuestionsForTeam(state, current.teamId);
  const afterCurrent = sameTeam.find(
    (question) => question.questionOrder > current.questionOrder && question.status === "pending",
  );
  if (afterCurrent) return afterCurrent;

  const teams = sortedTeams(state.teams);
  const currentTeamIndex = teams.findIndex((team) => team.id === current.teamId);

  for (let index = currentTeamIndex + 1; index < teams.length; index += 1) {
    const team = teams[index];
    if (!team) continue;
    const firstPending = roundQuestionsForTeam(state, team.id).find(
      (question) => question.status === "pending",
    );
    if (firstPending) return firstPending;
  }

  return undefined;
}

export function advanceAfterScore(state: CompetitionGameState): CompetitionEngineResult {
  if (state.gameStatus !== "QUESTION_SCORED") {
    return failure("INVALID_STATE", "Selesaikan penyimpanan skor terlebih dahulu.");
  }

  const current = getActiveTeamQuestion(state);
  if (!current) {
    return failure("INVALID_QUESTION", "Pertanyaan aktif tidak ditemukan.");
  }

  const nextQuestion = findNextTeamQuestion(state, current);
  if (nextQuestion) {
    return startCollectingForQuestion(state, nextQuestion);
  }

  let next = touch(state, {
    activeTeamQuestionId: null,
    activeMemberId: null,
  });
  const moved = transition(next, "ROUND_COMPLETE");
  if (!moved.ok) return moved;
  next = moved.state;

  const tie = detectTopScoreTie(next.teams);
  const events: CompetitionEngineEvent[] = [{ type: "ROUND_COMPLETE" }];
  if (tie.isTie) {
    events.push({ type: "TIE_DETECTED", teamIds: tie.teamIds });
  }

  return success(next, events);
}

export interface StartTieBreakerParams {
  questionSnapshot: GameQuestion;
  answerSnapshots: AnswerSnapshot[];
  participatingTeamIds: TeamId[];
  memberIdsByTeam: Record<TeamId, string[]>;
}

function buildTieTurnOrder(
  state: CompetitionGameState,
  participatingTeamIds: TeamId[],
  memberIdsByTeam: Record<TeamId, string[]>,
): Array<{ teamId: TeamId; memberId: string }> {
  const teams = sortedTeams(state.teams).filter((team) =>
    participatingTeamIds.includes(team.id),
  );
  const maxRounds = Math.max(
    ...teams.map((team) => memberIdsByTeam[team.id]?.length ?? 0),
    0,
  );
  const turns: Array<{ teamId: TeamId; memberId: string }> = [];
  for (let round = 0; round < maxRounds; round += 1) {
    for (const team of teams) {
      const memberId = memberIdsByTeam[team.id]?.[round];
      if (memberId) {
        turns.push({ teamId: team.id, memberId });
      }
    }
  }
  return turns;
}

function getActiveTieBreaker(state: CompetitionGameState): TieBreakerState | undefined {
  if (!state.activeTieBreakerId) return undefined;
  return state.tieBreakers.find((item) => item.id === state.activeTieBreakerId);
}

function currentTieTurn(
  tieBreaker: TieBreakerState,
  turnOrder: Array<{ teamId: TeamId; memberId: string }>,
): { teamId: TeamId; memberId: string } | undefined {
  return turnOrder[tieBreaker.currentTurnIndex];
}

function updateTieBreaker(
  state: CompetitionGameState,
  tieBreakerId: string,
  patch: Partial<TieBreakerState>,
): CompetitionGameState {
  return touch(state, {
    tieBreakers: state.tieBreakers.map((item) =>
      item.id === tieBreakerId ? { ...item, ...patch } : item,
    ),
  });
}

export function startTieBreaker(
  state: CompetitionGameState,
  params: StartTieBreakerParams,
): CompetitionEngineResult {
  if (state.gameStatus !== "ROUND_COMPLETE") {
    return failure("INVALID_STATE", "Rebutan hanya dapat dimulai setelah ronde selesai.");
  }

  const tie = detectTopScoreTie(state.teams);
  if (!tie.isTie) {
    return failure("NO_TIE", "Tidak ada skor tertinggi yang seri.");
  }

  if (params.participatingTeamIds.length < 2) {
    return failure("INVALID_TEAM", "Minimal dua tim harus ikut rebutan.");
  }

  const answerError = validateAnswerSnapshots(params.answerSnapshots);
  if (answerError) {
    return failure("INVALID_ANSWER", answerError);
  }

  const participatingTeams = params.participatingTeamIds.map((teamId) => ({
    teamId,
    memberIds: [...(params.memberIdsByTeam[teamId] ?? [])],
  }));

  const attemptNumber =
    state.tieBreakers.filter((item) => item.gameRoundId === state.currentRoundId).length + 1;

  const tieBreaker: TieBreakerState = {
    id: createId("tb"),
    gameRoundId: state.currentRoundId,
    attemptNumber,
    questionSnapshot: { ...params.questionSnapshot },
    answerSnapshots: cloneAnswers(params.answerSnapshots),
    participatingTeams,
    answers: [],
    answersRevealed: false,
    teamScores: Object.fromEntries(params.participatingTeamIds.map((id) => [id, 0])),
    winnerTeamId: null,
    status: "collecting",
    currentTurnIndex: 0,
  };

  let next = touch(state, {
    tieBreakers: [...state.tieBreakers, tieBreaker],
    activeTieBreakerId: tieBreaker.id,
  });

  const moved = transition(next, "TIE_BREAKER");
  if (!moved.ok) return moved;
  next = moved.state;

  return success(next, [{ type: "TIE_BREAKER_STARTED", tieBreakerId: tieBreaker.id }]);
}

function tieTurnOrderFor(state: CompetitionGameState, tieBreaker: TieBreakerState) {
  const memberIdsByTeam = Object.fromEntries(
    tieBreaker.participatingTeams.map((team) => [team.teamId, team.memberIds]),
  ) as Record<TeamId, string[]>;
  const teamIds = tieBreaker.participatingTeams.map((team) => team.teamId);
  return buildTieTurnOrder(state, teamIds, memberIdsByTeam);
}

export function submitTieAnswer(
  state: CompetitionGameState,
  text: string,
): CompetitionEngineResult {
  if (state.gameStatus !== "TIE_BREAKER") {
    return failure("INVALID_STATE", "Tidak sedang babak rebutan.");
  }

  const tieBreaker = getActiveTieBreaker(state);
  if (!tieBreaker || tieBreaker.status !== "collecting") {
    return failure("INVALID_STATE", "Rebutan tidak menerima jawaban saat ini.");
  }

  const submitted = text?.trim();
  if (!submitted) {
    return failure("INVALID_INPUT", "Jawaban tidak boleh kosong.");
  }

  const turns = tieTurnOrderFor(state, tieBreaker);
  const turn = currentTieTurn(tieBreaker, turns);
  if (!turn) {
    return failure("INVALID_STATE", "Giliran rebutan tidak ditemukan.");
  }

  if (
    tieBreaker.answers.some(
      (answer) => answer.memberId === turn.memberId && answer.teamId === turn.teamId,
    )
  ) {
    return failure("ANSWER_ALREADY_SUBMITTED", "Anggota ini sudah menjawab pada rebutan.");
  }

  const answer: TieBreakerAnswerState = {
    id: createId("tba"),
    tieBreakerId: tieBreaker.id,
    teamId: turn.teamId,
    memberId: turn.memberId,
    submittedAnswer: submitted,
    matchedAnswerId: null,
    matchedAnswerText: null,
    awardedPoints: 0,
    validationStatus: "PENDING",
    answerOrder: tieBreaker.answers.length + 1,
    submittedAt: Date.now(),
    validatedAt: null,
  };

  const nextTurnIndex = tieBreaker.currentTurnIndex + 1;
  const allSubmitted = nextTurnIndex >= turns.length;

  const next = updateTieBreaker(state, tieBreaker.id, {
    answers: [...tieBreaker.answers, answer],
    currentTurnIndex: nextTurnIndex,
    status: allSubmitted ? "validating" : "collecting",
  });

  return success(next, [
    {
      type: "MEMBER_ANSWER_SUBMITTED",
      memberId: turn.memberId,
      answerId: answer.id,
    },
  ]);
}

function tieAcceptedCanonicalIds(answers: TieBreakerAnswerState[]): Set<string> {
  const ids = new Set<string>();
  for (const answer of answers) {
    if (answer.validationStatus === "ACCEPTED" && answer.matchedAnswerId) {
      ids.add(answer.matchedAnswerId);
    }
  }
  return ids;
}

function applyTieValidation(
  state: CompetitionGameState,
  tieAnswerId: string,
  matchedAnswerId: string | null,
  status: ValidationStatus,
  points: number,
  matchedAnswerText: string | null,
): CompetitionEngineResult {
  const tieBreaker = getActiveTieBreaker(state);
  if (!tieBreaker || tieBreaker.status !== "validating") {
    return failure("INVALID_STATE", "Tidak dalam fase validasi rebutan.");
  }

  const tieAnswer = tieBreaker.answers.find((item) => item.id === tieAnswerId);
  if (!tieAnswer) {
    return failure("ANSWER_NOT_FOUND", "Jawaban rebutan tidak ditemukan.");
  }
  if (tieAnswer.validationStatus !== "PENDING") {
    return failure("ANSWER_ALREADY_VALIDATED", "Jawaban rebutan sudah divalidasi.");
  }

  const updatedAnswer: TieBreakerAnswerState = {
    ...tieAnswer,
    validationStatus: status,
    matchedAnswerId,
    matchedAnswerText,
    awardedPoints: points,
    validatedAt: Date.now(),
  };

  const answers = tieBreaker.answers.map((item) =>
    item.id === tieAnswerId ? updatedAnswer : item,
  );

  let teamScores = { ...tieBreaker.teamScores };
  if (status === "ACCEPTED" && points > 0) {
    teamScores = {
      ...teamScores,
      [tieAnswer.teamId]: (teamScores[tieAnswer.teamId] ?? 0) + points,
    };
  }

  const next = updateTieBreaker(state, tieBreaker.id, {
    answers,
    teamScores,
  });

  const events: CompetitionEngineEvent[] = [];
  if (status === "ACCEPTED") {
    events.push({ type: "ANSWER_ACCEPTED", answerId: tieAnswerId, points });
  } else if (status === "REJECTED") {
    events.push({ type: "ANSWER_REJECTED", answerId: tieAnswerId });
  }

  return success(next, events);
}

export function acceptTieAnswer(
  state: CompetitionGameState,
  tieAnswerId: string,
  matchedAnswerId: string,
): CompetitionEngineResult {
  const tieBreaker = getActiveTieBreaker(state);
  if (!tieBreaker) {
    return failure("INVALID_STATE", "Rebutan aktif tidak ditemukan.");
  }

  const tieAnswer = tieBreaker.answers.find((item) => item.id === tieAnswerId);
  if (!tieAnswer) {
    return failure("ANSWER_NOT_FOUND", "Jawaban rebutan tidak ditemukan.");
  }

  const snapshot = findAnswerById(tieBreaker.answerSnapshots, matchedAnswerId);
  if (!snapshot) {
    return failure("INVALID_ANSWER", "Kunci jawaban tidak ditemukan.");
  }

  if (tieAcceptedCanonicalIds(tieBreaker.answers).has(matchedAnswerId)) {
    return applyTieValidation(
      state,
      tieAnswerId,
      matchedAnswerId,
      "DUPLICATE",
      0,
      snapshot.answerText,
    );
  }

  const match = matchAnswer(
    tieAnswer.submittedAnswer,
    tieBreaker.answerSnapshots,
    [...tieAcceptedCanonicalIds(tieBreaker.answers)],
  );

  const isExact =
    match.status === "match" &&
    match.candidates.some((candidate) => candidate.answerId === matchedAnswerId);

  if (!isExact) {
    return failure("INVALID_ANSWER", "Jawaban tidak cocok dengan kunci yang dipilih.");
  }

  return applyTieValidation(
    state,
    tieAnswerId,
    matchedAnswerId,
    "ACCEPTED",
    snapshot.points,
    snapshot.answerText,
  );
}

export function rejectTieAnswer(
  state: CompetitionGameState,
  tieAnswerId: string,
): CompetitionEngineResult {
  return applyTieValidation(state, tieAnswerId, null, "REJECTED", 0, null);
}

export function overrideTieAnswer(
  state: CompetitionGameState,
  tieAnswerId: string,
  matchedAnswerId: string,
): CompetitionEngineResult {
  const tieBreaker = getActiveTieBreaker(state);
  if (!tieBreaker) {
    return failure("INVALID_STATE", "Rebutan aktif tidak ditemukan.");
  }

  const snapshot = findAnswerById(tieBreaker.answerSnapshots, matchedAnswerId);
  if (!snapshot) {
    return failure("INVALID_ANSWER", "Kunci jawaban tidak ditemukan.");
  }

  if (tieAcceptedCanonicalIds(tieBreaker.answers).has(matchedAnswerId)) {
    return applyTieValidation(
      state,
      tieAnswerId,
      matchedAnswerId,
      "DUPLICATE",
      0,
      snapshot.answerText,
    );
  }

  return applyTieValidation(
    state,
    tieAnswerId,
    matchedAnswerId,
    "ACCEPTED",
    snapshot.points,
    snapshot.answerText,
  );
}

export function revealTieAnswers(state: CompetitionGameState): CompetitionEngineResult {
  const tieBreaker = getActiveTieBreaker(state);
  if (!tieBreaker || tieBreaker.status !== "validating") {
    return failure("INVALID_STATE", "Jawaban rebutan belum siap dibuka.");
  }

  const allValidated = tieBreaker.answers.every((answer) => answer.validationStatus !== "PENDING");
  if (!allValidated) {
    return failure("NOT_ALL_VALIDATED", "Belum semua jawaban rebutan divalidasi.");
  }

  const next = updateTieBreaker(state, tieBreaker.id, { answersRevealed: true });
  return success(next);
}

export function completeTieBreaker(state: CompetitionGameState): CompetitionEngineResult {
  const tieBreaker = getActiveTieBreaker(state);
  if (!tieBreaker) {
    return failure("INVALID_STATE", "Rebutan aktif tidak ditemukan.");
  }
  if (!tieBreaker.answersRevealed) {
    return failure("INVALID_STATE", "Buka kunci jawaban rebutan terlebih dahulu.");
  }

  const ranked = Object.entries(tieBreaker.teamScores).sort((a, b) => b[1] - a[1]);
  const topScore = ranked[0]?.[1] ?? 0;
  const winners = ranked.filter(([, score]) => score === topScore).map(([teamId]) => teamId);
  const winnerTeamId = winners.length === 1 ? winners[0] ?? null : null;

  let next = updateTieBreaker(state, tieBreaker.id, {
    status: "completed",
    winnerTeamId,
  });

  for (const [teamId, score] of Object.entries(tieBreaker.teamScores)) {
    if (score > 0) {
      const team = getTeam(next, teamId);
      if (team) {
        next = updateTeams(next, teamId, { totalScore: team.totalScore + score });
      }
    }
  }

  next = touch(next, { activeTieBreakerId: null });
  const moved = transition(next, "ADVANCEMENT");
  if (!moved.ok) return moved;

  return success(moved.state, [
    { type: "TIE_BREAKER_COMPLETED", winnerTeamId },
  ]);
}

export function selectQualifiedTeams(
  state: CompetitionGameState,
  teamIds: TeamId[],
): CompetitionEngineResult {
  if (
    state.gameStatus !== "ROUND_COMPLETE" &&
    state.gameStatus !== "ADVANCEMENT"
  ) {
    return failure("INVALID_STATE", "Tim lolos belum dapat dipilih.");
  }

  const known = new Set(state.teams.map((team) => team.id));
  if (teamIds.some((id) => !known.has(id))) {
    return failure("INVALID_TEAM", "Ada tim yang tidak dikenal.");
  }

  let next = touch(state, { qualifiedTeamIds: [...teamIds] });
  if (state.gameStatus === "ROUND_COMPLETE") {
    const moved = transition(next, "ADVANCEMENT");
    if (!moved.ok) return moved;
    next = moved.state;
    next = touch(next, { qualifiedTeamIds: [...teamIds] });
  }

  return success(next, [{ type: "QUALIFIED_SELECTED", teamIds }]);
}

export interface CreateNextRoundParams {
  roundId: string;
  assignments: AssignTeamQuestionsInput[];
}

export function createNextRound(
  state: CompetitionGameState,
  params: CreateNextRoundParams,
): CompetitionEngineResult {
  if (state.gameStatus !== "ADVANCEMENT") {
    return failure("INVALID_STATE", "Babak baru hanya dapat dibuat setelah seleksi.");
  }
  if (!params.roundId?.trim()) {
    return failure("INVALID_INPUT", "ID babak tidak valid.");
  }

  const filteredTeams =
    state.qualifiedTeamIds.length > 0
      ? state.teams.filter((team) => state.qualifiedTeamIds.includes(team.id))
      : state.teams;

  if (filteredTeams.length < MIN_TEAMS) {
    return failure("INVALID_TEAM", "Tim yang lolos tidak cukup untuk babak baru.");
  }

  const reset = transition(
    touch(state, {
      teams: filteredTeams,
      currentRoundId: params.roundId,
      currentRoundNumber: state.currentRoundNumber + 1,
      qualifiedTeamIds: [],
      activeTeamQuestionId: null,
      activeMemberId: null,
      pendingAnswerInput: "",
      activeTieBreakerId: null,
    }),
    "SETUP",
  );
  if (!reset.ok) return reset;

  const assigned = assignTeamQuestions(reset.state, params.assignments);
  if (!assigned.ok) return assigned;

  const started = startCompetition(assigned.state);
  if (!started.ok) return started;

  const events: CompetitionEngineEvent[] = [
    { type: "NEXT_ROUND_CREATED", roundId: params.roundId },
    ...started.events,
  ];

  return success(started.state, events);
}

export function finishGame(state: CompetitionGameState): CompetitionEngineResult {
  if (
    state.gameStatus !== "ROUND_COMPLETE" &&
    state.gameStatus !== "ADVANCEMENT"
  ) {
    return failure("INVALID_STATE", "Permainan belum dapat diselesaikan.");
  }

  const moved = transition(state, "GAME_COMPLETED");
  if (!moved.ok) return moved;

  return success(moved.state, [{ type: "GAME_COMPLETED" }]);
}

export function pauseGame(state: CompetitionGameState): CompetitionEngineResult {
  if (!canPauseCompetition(state.gameStatus)) {
    return failure("INVALID_STATE", "Permainan tidak dapat dijeda pada fase ini.");
  }

  return success(
    touch(state, {
      pausedFromState: state.gameStatus,
      gameStatus: "PAUSED",
    }),
    [{ type: "GAME_PAUSED" }],
  );
}

export function resumeGame(state: CompetitionGameState): CompetitionEngineResult {
  if (state.gameStatus !== "PAUSED" || !state.pausedFromState) {
    return failure("INVALID_STATE", "Permainan tidak sedang dijeda.");
  }
  if (state.pausedFromState === "PAUSED") {
    return failure("INVALID_STATE", "State asal permainan tidak valid.");
  }

  return success(
    touch(state, {
      gameStatus: state.pausedFromState,
      pausedFromState: null,
    }),
    [{ type: "GAME_RESUMED" }],
  );
}

export function undoToState(
  _current: CompetitionGameState,
  previous: CompetitionGameState,
): CompetitionEngineResult {
  return success(previous);
}

export function getClaimedAnswerIdsForTeamQuestion(
  state: CompetitionGameState,
  teamQuestionId: string,
): string[] {
  return claimedCanonicalIds(memberAnswersForQuestion(state, teamQuestionId));
}

export { normalizeAnswerText, matchAnswer, findAnswerById };