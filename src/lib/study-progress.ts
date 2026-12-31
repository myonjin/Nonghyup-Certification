import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { QuizQuestion } from "./quiz";
import {
  StudySyncController,
  supabaseStudyTransport,
  type StudyCloudScope,
  type CloudSnapshot,
} from "./study-cloud";

export type StudyRecord = {
  choice: number | null;
  correct: boolean | null;
  attempts: number;
  wrongAttempts: number;
  bookmarked: boolean;
  updatedAt: string;
};
export type StudyRound = {
  ids: string[];
  answers: number[];
  choice: number | null;
  checked: boolean;
  label: string;
};
export type StudyState = { records: Record<string, StudyRecord>; round: StudyRound | null };

export function emptyStudyState(): StudyState {
  return { records: {}, round: null };
}

export function questionFingerprint(question: QuizQuestion): string {
  return JSON.stringify([
    question.prompt,
    question.choices,
    question.answer_index,
    question.question_kind ?? "multiple_choice",
    // 기존 선택형 문항의 기록을 유지하고, 모범답안이 변경된 주관식만 다시 푼다.
    ...(question.model_answer ? [question.model_answer] : []),
  ]);
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function integer(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
function validChoice(value: unknown, question: QuizQuestion): value is number {
  return integer(value) && value < question.choices.length;
}

/** Recover only records whose question content still matches the saved version. */
export function parseStudyState(
  raw: string | null,
  questions: readonly QuizQuestion[],
): StudyState {
  if (!raw) return emptyStudyState();
  let saved: unknown;
  try {
    saved = JSON.parse(raw);
  } catch {
    return emptyStudyState();
  }
  if (
    !object(saved) ||
    saved["version"] !== 1 ||
    !object(saved["fingerprints"]) ||
    !object(saved["state"]) ||
    !object(saved["state"]["records"])
  )
    return emptyStudyState();

  const fingerprints = saved["fingerprints"];
  const savedRecords = saved["state"]["records"];
  const known = new Map(questions.map((q) => [q.id, q]));
  const current = new Set(
    questions.filter((q) => fingerprints[q.id] === questionFingerprint(q)).map((q) => q.id),
  );
  const records: Record<string, StudyRecord> = {};
  for (const q of questions) {
    const row = savedRecords[q.id];
    if (
      !current.has(q.id) ||
      !object(row) ||
      !integer(row["attempts"]) ||
      !integer(row["wrongAttempts"]) ||
      row["wrongAttempts"] > row["attempts"] ||
      typeof row["bookmarked"] !== "boolean" ||
      typeof row["updatedAt"] !== "string" ||
      !Number.isFinite(Date.parse(row["updatedAt"]))
    )
      continue;
    if (row["attempts"] === 0) {
      if (row["choice"] !== null || row["correct"] !== null || row["wrongAttempts"] !== 0) continue;
      records[q.id] = {
        choice: null,
        correct: null,
        attempts: 0,
        wrongAttempts: 0,
        bookmarked: row["bookmarked"],
        updatedAt: row["updatedAt"],
      };
    } else if (validChoice(row["choice"], q) && typeof row["correct"] === "boolean") {
      const correct = row["choice"] === q.answer_index;
      if (row["correct"] !== correct || (!correct && row["wrongAttempts"] === 0)) continue;
      records[q.id] = {
        choice: row["choice"],
        correct,
        attempts: row["attempts"],
        wrongAttempts: row["wrongAttempts"],
        bookmarked: row["bookmarked"],
        updatedAt: row["updatedAt"],
      };
    }
  }

  const round = saved["state"]["round"];
  const result: StudyState = { records, round: null };
  if (
    !object(round) ||
    !Array.isArray(round["ids"]) ||
    !Array.isArray(round["answers"]) ||
    round["ids"].length === 0 ||
    round["ids"].length > questions.length ||
    round["answers"].length > round["ids"].length ||
    typeof round["checked"] !== "boolean" ||
    typeof round["label"] !== "string" ||
    !round["label"].trim() ||
    round["label"].length > 100 ||
    !round["ids"].every((id): id is string => typeof id === "string" && current.has(id)) ||
    new Set(round["ids"]).size !== round["ids"].length
  )
    return result;
  const ids = round["ids"];
  const answers = round["answers"];
  if (
    !answers.every((answer, index) => {
      const q = known.get(ids[index]!);
      return !!q && validChoice(answer, q);
    })
  )
    return result;
  if (round["checked"]) {
    if (!answers.length || round["choice"] !== answers[answers.length - 1]) return result;
  } else if (round["choice"] !== null) {
    const q = known.get(ids[answers.length]!);
    if (!q || !validChoice(round["choice"], q)) return result;
  }
  result.round = {
    ids,
    answers: answers as number[],
    choice: round["choice"] as number | null,
    checked: round["checked"],
    label: round["label"],
  };
  return result;
}

export function serializeStudyState(state: StudyState, questions: readonly QuizQuestion[]): string {
  return JSON.stringify({
    version: 1,
    fingerprints: Object.fromEntries(questions.map((q) => [q.id, questionFingerprint(q)])),
    state,
  });
}

/** Browser-local records are scoped by the caller's account, set, and selected mode. */
function useLocalStudyProgress(
  storageKey: string,
  stableQuestions: QuizQuestion[],
  signature: string,
  enabled: boolean,
) {
  const [snapshot, setSnapshot] = useState<{
    key: string;
    signature: string;
    state: StudyState;
    dirty: boolean;
  } | null>(null);
  const [saveError, setSaveError] = useState(false);
  const loaded = snapshot?.key === storageKey && snapshot.signature === signature;
  const state = loaded ? snapshot.state : emptyStudyState();

  useEffect(() => {
    if (!enabled) return;
    let next = emptyStudyState();
    let failed = false;
    try {
      next = parseStudyState(window.localStorage.getItem(storageKey), stableQuestions);
    } catch {
      failed = true;
    }
    setSaveError(failed);
    setSnapshot({ key: storageKey, signature, state: next, dirty: false });
  }, [storageKey, signature, stableQuestions, enabled]);

  useEffect(() => {
    if (
      !enabled ||
      !snapshot ||
      !snapshot.dirty ||
      snapshot.key !== storageKey ||
      snapshot.signature !== signature
    )
      return;
    try {
      window.localStorage.setItem(storageKey, serializeStudyState(snapshot.state, stableQuestions));
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }, [snapshot, storageKey, signature, stableQuestions, enabled]);

  const update: Dispatch<SetStateAction<StudyState>> = useCallback(
    (next) => {
      setSnapshot((previous) => {
        if (!previous || previous.key !== storageKey || previous.signature !== signature)
          return previous;
        const state = typeof next === "function" ? next(previous.state) : next;
        return { ...previous, state, dirty: true };
      });
    },
    [storageKey, signature],
  );

  return { state, update, loaded, saveError };
}

/** Signed-in records sync through RLS; guests retain browser-local storage only. */
export function useStudyProgress(
  storageKey: string,
  questions: QuizQuestion[],
  cloud?: StudyCloudScope,
) {
  const signature = useMemo(
    () => JSON.stringify(questions.map((q) => [q.id, questionFingerprint(q)])),
    [questions],
  );
  // A refetch with identical question content should not restart local recovery or cloud sync.
  const stableQuestions = useMemo(() => questions, [signature]); // eslint-disable-line react-hooks/exhaustive-deps
  const local = useLocalStudyProgress(storageKey, stableQuestions, signature, !cloud);
  const { userId, setId, mode } = cloud ?? {};
  const scopeKey = useMemo(
    () => (userId ? JSON.stringify([userId, setId, mode, storageKey, signature]) : ""),
    [userId, setId, mode, storageKey, signature],
  );
  const cloudRef = useRef<StudySyncController | null>(null);
  const [remote, setRemote] = useState<{ key: string; snapshot: CloudSnapshot } | null>(null);
  useEffect(() => {
    if (!cloud) return;
    const scope = cloud;
    // Access to localStorage itself can throw in privacy-restricted browsers.
    const storage = {
      getItem: (key: string) => window.localStorage.getItem(key),
      setItem: (key: string, value: string) => window.localStorage.setItem(key, value),
    };
    const controller = new StudySyncController(
      storageKey,
      stableQuestions,
      storage,
      supabaseStudyTransport(scope),
    );
    cloudRef.current = controller;
    const publish = () => setRemote({ key: scopeKey, snapshot: controller.getSnapshot() });
    publish();
    const unsubscribe = controller.subscribe(publish);
    void controller.start();
    const retry = () => controller.retry();
    window.addEventListener("online", retry);
    window.addEventListener("focus", retry);
    return () => {
      unsubscribe();
      controller.stop();
      if (cloudRef.current === controller) cloudRef.current = null;
      window.removeEventListener("online", retry);
      window.removeEventListener("focus", retry);
    };
  }, [scopeKey, stableQuestions]); // eslint-disable-line react-hooks/exhaustive-deps
  const update: Dispatch<SetStateAction<StudyState>> = useCallback(
    (next) => cloudRef.current?.update(next),
    [],
  );
  const retrySync = useCallback(() => cloudRef.current?.retry(), []);
  if (!cloud) return { ...local, syncStatus: "local" as const, retrySync, loadError: false };
  const snapshot =
    remote?.key === scopeKey
      ? remote.snapshot
      : {
          state: emptyStudyState(),
          loaded: false,
          saveError: false,
          loadError: false,
          syncStatus: "loading" as const,
        };
  return { ...snapshot, update, retrySync };
}
