import type { QuizQuestion } from "./quiz";
import { getSupabase } from "./supabase";
import {
  emptyStudyState,
  parseStudyState,
  questionFingerprint,
  serializeStudyState,
  type StudyRecord,
  type StudyRound,
  type StudyState,
} from "./study-progress";

export type StudyCloudScope = {
  userId: string;
  setId: string;
  mode: "all" | "ox" | "multiple_choice";
};
export type SyncStatus = "local" | "loading" | "saving" | "synced" | "error";
export type CloudSnapshot = {
  state: StudyState;
  loaded: boolean;
  loadError: boolean;
  saveError: boolean;
  syncStatus: SyncStatus;
};
type CloudMeta = {
  ack: Record<string, number>;
  answers: Record<string, string>;
  bookmarks: Record<string, string>;
  roundAt: string;
};
export type StudyPayload = {
  version: 1;
  fingerprints: Record<string, string>;
  state: StudyState;
  cloud: CloudMeta;
};
export type StudyCloudRow = { payload: unknown; revision: number };
export type StudyTransport = {
  read: () => Promise<StudyCloudRow | null>;
  compareAndSwap: (revision: number | null, payload: StudyPayload) => Promise<boolean>;
};
type RecordChange = { before: StudyRecord | null; after: StudyRecord | null; fingerprint: string };
export type StudyOperation = {
  writer: string;
  sequence: number;
  at: string;
  kind: "delta" | "migration";
  records: Record<string, RecordChange>;
  round?: {
    before: StudyRound | null;
    after: StudyRound | null;
    fingerprints: Record<string, string>;
  };
};
type Journal = { version: 1; baseline: StudyPayload; pending: StudyOperation[] };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const blankMeta = (): CloudMeta => ({ ack: {}, answers: {}, bookmarks: {}, roundAt: "" });
function object(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}
function times(v: unknown) {
  return Object.fromEntries(
    object(v)
      ? Object.entries(v).filter(
          ([, value]) => typeof value === "string" && Number.isFinite(Date.parse(value)),
        )
      : [],
  ) as Record<string, string>;
}
export function studyPayload(
  state: StudyState,
  questions: readonly QuizQuestion[],
  cloud = blankMeta(),
): StudyPayload {
  return { ...JSON.parse(serializeStudyState(state, questions)), cloud } as StudyPayload;
}
export function decodeStudyPayload(raw: unknown, questions: readonly QuizQuestion[]): StudyPayload {
  const state = parseStudyState(JSON.stringify(raw), questions);
  const meta = object(raw) && object(raw["cloud"]) ? raw["cloud"] : {};
  const ack = object(meta["ack"])
    ? (Object.fromEntries(
        Object.entries(meta["ack"]).filter(
          ([, v]) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0,
        ),
      ) as Record<string, number>)
    : {};
  return studyPayload(state, questions, {
    ack,
    answers: times(meta["answers"]),
    bookmarks: times(meta["bookmarks"]),
    roundAt: typeof meta["roundAt"] === "string" ? meta["roundAt"] : "",
  });
}
export function makeStudyOperation(
  before: StudyState,
  after: StudyState,
  questions: readonly QuizQuestion[],
  writer: string,
  sequence: number,
  kind: StudyOperation["kind"] = "delta",
): StudyOperation {
  const records: Record<string, RecordChange> = {};
  for (const q of questions) {
    const a = before.records[q.id] ?? null,
      b = after.records[q.id] ?? null;
    if (!same(a, b)) records[q.id] = { before: a, after: b, fingerprint: questionFingerprint(q) };
  }
  return {
    writer,
    sequence,
    kind,
    at: new Date().toISOString(),
    records,
    ...(!same(before.round, after.round)
      ? {
          round: {
            before: before.round,
            after: after.round,
            fingerprints: Object.fromEntries(questions.map((q) => [q.id, questionFingerprint(q)])),
          },
        }
      : {}),
  };
}

function readOperation(raw: unknown, questions: readonly QuizQuestion[]): StudyOperation {
  if (
    !object(raw) ||
    typeof raw["writer"] !== "string" ||
    raw["writer"].length > 100 ||
    !raw["writer"] ||
    typeof raw["sequence"] !== "number" ||
    !Number.isSafeInteger(raw["sequence"]) ||
    raw["sequence"] < 1 ||
    !object(raw["records"]) ||
    (raw["kind"] !== "delta" && raw["kind"] !== "migration") ||
    typeof raw["at"] !== "string" ||
    !Number.isFinite(Date.parse(raw["at"]))
  )
    throw new Error("invalid journal operation");
  const records: Record<string, RecordChange> = {};
  for (const [id, change] of Object.entries(raw["records"])) {
    if (
      !object(change) ||
      typeof change["fingerprint"] !== "string" ||
      !("before" in change) ||
      !("after" in change)
    )
      throw new Error("invalid journal change");
    const q = questions.find((question) => question.id === id);
    if (!q || questionFingerprint(q) !== change["fingerprint"]) continue;
    const read = (value: unknown): StudyRecord | null => {
      if (value === null) return null;
      const parsed = parseStudyState(
        JSON.stringify({
          version: 1,
          fingerprints: { [id]: change["fingerprint"] },
          state: { records: { [id]: value }, round: null },
        }),
        [q],
      ).records[id];
      if (!parsed) throw new Error("invalid journal record");
      return parsed;
    };
    records[id] = {
      before: read(change["before"]),
      after: read(change["after"]),
      fingerprint: change["fingerprint"],
    };
  }
  const result: StudyOperation = {
    writer: raw["writer"],
    sequence: raw["sequence"],
    at: raw["at"],
    kind: raw["kind"],
    records,
  };
  const round = raw["round"];
  if (round !== undefined) {
    if (
      !object(round) ||
      !object(round["fingerprints"]) ||
      !("before" in round) ||
      !("after" in round)
    )
      throw new Error("invalid journal round");
    const fingerprints = round["fingerprints"];
    const changed = [round["before"], round["after"]].some(
      (value) =>
        object(value) &&
        Array.isArray(value["ids"]) &&
        value["ids"].some((id) => {
          const q = questions.find((question) => question.id === id);
          return !q || fingerprints[q.id] !== questionFingerprint(q);
        }),
    );
    if (!changed) {
      const read = (value: unknown) => {
        if (value === null) return null;
        const parsed = parseStudyState(
          JSON.stringify({ version: 1, fingerprints, state: { records: {}, round: value } }),
          questions,
        ).round;
        if (!parsed) throw new Error("invalid journal round state");
        return parsed;
      };
      result.round = {
        before: read(round["before"]),
        after: read(round["after"]),
        fingerprints: Object.fromEntries(questions.map((q) => [q.id, questionFingerprint(q)])),
      };
    }
  }
  return result;
}

/** Rebase only fields changed by this device, retaining untouched remote answers/bookmarks. */
export function mergeStudyOperation(
  remote: StudyPayload,
  operation: StudyOperation,
  questions: readonly QuizQuestion[],
): StudyPayload {
  if ((remote.cloud.ack[operation.writer] ?? 0) >= operation.sequence) return remote;
  const result = structuredClone(remote);
  const known = new Map(questions.map((q) => [q.id, q]));
  for (const [id, change] of Object.entries(operation.records)) {
    const q = known.get(id);
    if (!q || change.fingerprint !== questionFingerprint(q)) continue;
    const current = result.state.records[id],
      { before, after } = change;
    if (!after) {
      if (same(current ?? null, before)) delete result.state.records[id];
      continue;
    }
    const isMigration = operation.kind === "migration";
    const attempts = isMigration
      ? Math.max(current?.attempts ?? 0, after.attempts)
      : Math.max(0, (current?.attempts ?? 0) + after.attempts - (before?.attempts ?? 0));
    const wrongAttempts = isMigration
      ? Math.max(current?.wrongAttempts ?? 0, after.wrongAttempts)
      : Math.max(
          0,
          (current?.wrongAttempts ?? 0) + after.wrongAttempts - (before?.wrongAttempts ?? 0),
        );
    const attempted = after.attempts > (before?.attempts ?? 0);
    const localAnswerAt = after.updatedAt;
    const remoteAnswerAt = result.cloud.answers[id] ?? (current?.attempts ? current.updatedAt : "");
    const answerWins = attempted && (!current?.attempts || localAnswerAt >= remoteAnswerAt);
    const bookmarkChanged = after.bookmarked !== (before?.bookmarked ?? false);
    const bookmarkAt = result.cloud.bookmarks[id] ?? current?.updatedAt ?? "";
    const bookmarkWins = bookmarkChanged && after.updatedAt >= bookmarkAt;
    const latestAnswer = answerWins ? after : (current ?? after);
    result.state.records[id] = {
      ...latestAnswer,
      attempts,
      wrongAttempts: Math.min(attempts, wrongAttempts),
      bookmarked: bookmarkWins ? after.bookmarked : (current?.bookmarked ?? false),
      updatedAt: [current?.updatedAt ?? "", after.updatedAt].sort().at(-1)!,
    };
    if (attempts === 0) {
      result.state.records[id]!.choice = null;
      result.state.records[id]!.correct = null;
    }
    if (answerWins) result.cloud.answers[id] = localAnswerAt;
    if (bookmarkWins) result.cloud.bookmarks[id] = after.updatedAt;
  }
  if (
    operation.round &&
    operation.at >= result.cloud.roundAt &&
    (operation.kind !== "migration" || remote.state.round === null)
  ) {
    result.state.round = operation.round.after;
    result.cloud.roundAt = operation.at;
  }
  result.cloud.ack[operation.writer] = operation.sequence;
  return result;
}

// 문제집을 열 때 문제와 학습 기록을 동시에 받는다. 문제를 다 받은 뒤에야 기록을 부르면 그만큼 더 기다린다.
// 미리 받은 기록은 한 번만, 그것도 방금 받은 것만 쓴다. 오래되면 다른 기기에서 푼 내용이 빠져 보일 수 있다.
const PRIMED_MS = 10_000;
const primed = new Map<string, { at: number; row: Promise<StudyCloudRow | null> }>();
const scopeKey = ({ userId, setId, mode }: StudyCloudScope) => `${userId}:${setId}:${mode}`;
function takePrimed(scope: StudyCloudScope) {
  const key = scopeKey(scope);
  const early = primed.get(key);
  primed.delete(key);
  return early && Date.now() - early.at < PRIMED_MS ? early.row : null;
}
export function primeStudyProgress(scope: StudyCloudScope) {
  const key = scopeKey(scope);
  const early = primed.get(key);
  if (early && Date.now() - early.at < PRIMED_MS) return;
  primed.delete(key);
  const row = supabaseStudyTransport(scope).read();
  // 실패하면 원래 순서대로 다시 읽으면서 오류를 알린다
  row.catch(() => primed.delete(key));
  primed.set(key, { at: Date.now(), row });
}

export function supabaseStudyTransport(scope: StudyCloudScope): StudyTransport {
  const client = () => {
    const c = getSupabase();
    if (!c) throw new Error("학습 서버에 연결할 수 없어요.");
    return c;
  };
  return {
    async read() {
      const early = takePrimed(scope);
      if (early) return early;
      const { data, error } = await client()
        .from("user_study_progress")
        .select("payload,revision")
        .eq("user_id", scope.userId)
        .eq("set_id", scope.setId)
        .eq("mode", scope.mode)
        .maybeSingle();
      if (error) throw error;
      return data as StudyCloudRow | null;
    },
    async compareAndSwap(revision, payload) {
      if (revision === null) {
        const { error } = await client().from("user_study_progress").insert({
          user_id: scope.userId,
          set_id: scope.setId,
          mode: scope.mode,
          payload,
          revision: 1,
        });
        if (error?.code === "23505") return false;
        if (error) throw error;
        return true;
      }
      const { data, error } = await client()
        .from("user_study_progress")
        .update({ payload, revision: revision + 1 })
        .eq("user_id", scope.userId)
        .eq("set_id", scope.setId)
        .eq("mode", scope.mode)
        .eq("revision", revision)
        .select("payload,revision")
        .maybeSingle();
      if (error) throw error;
      return data !== null;
    },
  };
}

/** A durable browser journal + optimistic CAS queue. One controller belongs to one account scope. */
export class StudySyncController {
  private journal: Journal;
  private listeners = new Set<() => void>();
  private running: Promise<void> | null = null;
  private stopped = false;
  private writer = crypto.randomUUID();
  private sequence = 0;
  private storageFailed = false;
  private recoveryRaw: string | null = null;
  private snapshot: CloudSnapshot;
  readonly journalKey: string;
  constructor(
    private key: string,
    private questions: QuizQuestion[],
    private storage: Pick<Storage, "getItem" | "setItem">,
    private transport: StudyTransport,
  ) {
    this.journalKey = key + ":cloud-journal-v1";
    this.journal = {
      version: 1,
      baseline: studyPayload(emptyStudyState(), questions),
      pending: [],
    };
    let raw: string | null = null;
    try {
      raw = storage.getItem(this.journalKey);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (!object(parsed) || parsed["version"] !== 1 || !Array.isArray(parsed["pending"]))
          throw new Error("invalid journal");
        this.journal.baseline = decodeStudyPayload(parsed["baseline"], questions);
        // Validate nested records and invalidate rounds whose question content changed.
        this.journal.pending = parsed["pending"].map((op) => readOperation(op, questions));
      } else {
        const legacy = parseStudyState(storage.getItem(key), questions);
        if (Object.keys(legacy.records).length || legacy.round)
          this.journal.pending.push(
            makeStudyOperation(
              emptyStudyState(),
              legacy,
              questions,
              this.writer,
              ++this.sequence,
              "migration",
            ),
          );
        this.persist();
      }
    } catch {
      this.storageFailed = true;
      this.recoveryRaw = raw;
      // Keep the corrupt journal for recovery, and salvage only a validated local backup.
      this.journal = {
        version: 1,
        baseline: studyPayload(emptyStudyState(), questions),
        pending: [],
      };
      try {
        const backup = parseStudyState(storage.getItem(key), questions);
        if (Object.keys(backup.records).length || backup.round)
          this.journal.pending.push(
            makeStudyOperation(
              emptyStudyState(),
              backup,
              questions,
              this.writer,
              ++this.sequence,
              "migration",
            ),
          );
      } catch {
        /* Remote load remains available when browser storage is blocked. */
      }
    }
    this.snapshot = {
      state: this.optimistic(),
      loaded: false,
      loadError: false,
      saveError: this.storageFailed,
      syncStatus: "loading",
    };
  }
  getSnapshot = () => this.snapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private emit(patch: Partial<CloudSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    if (!this.stopped) this.listeners.forEach((listener) => listener());
  }
  private optimistic() {
    return this.journal.pending.reduce(
      (payload, op) => mergeStudyOperation(payload, op, this.questions),
      this.journal.baseline,
    ).state;
  }
  private persist() {
    try {
      if (this.recoveryRaw) {
        this.storage.setItem(this.journalKey + ":recovery", this.recoveryRaw);
        this.recoveryRaw = null;
      }
      this.storage.setItem(this.journalKey, JSON.stringify(this.journal));
      this.storage.setItem(this.key, serializeStudyState(this.optimistic(), this.questions));
      this.storageFailed = false;
    } catch {
      this.storageFailed = true;
    }
  }
  update(next: StudyState | ((previous: StudyState) => StudyState)) {
    if (!this.snapshot.loaded || this.stopped) return;
    const before = this.snapshot.state;
    const after = typeof next === "function" ? next(before) : next;
    if (same(before, after)) return;
    this.journal.pending.push(
      makeStudyOperation(before, after, this.questions, this.writer, ++this.sequence),
    );
    this.persist();
    this.emit({ state: this.optimistic(), syncStatus: "saving", saveError: this.storageFailed });
    void this.sync();
  }
  start = () => this.sync();
  retry = () => {
    void this.sync();
  };
  stop() {
    this.stopped = true;
    this.listeners.clear();
  }
  private sync(): Promise<void> {
    if (this.running) return this.running;
    if (this.stopped) return Promise.resolve();
    this.running = this.flush().finally(() => {
      this.running = null;
    });
    return this.running;
  }
  private async flush() {
    this.emit({ syncStatus: this.snapshot.loaded ? "saving" : "loading", loadError: false });
    try {
      let conflicts = 0;
      while (!this.stopped) {
        const row = await this.transport.read();
        if (this.stopped) return;
        const remote = decodeStudyPayload(row?.payload ?? null, this.questions);
        const pending = [...this.journal.pending];
        const desired = pending.reduce(
          (payload, op) => mergeStudyOperation(payload, op, this.questions),
          remote,
        );
        const needsWrite = !same(remote, desired);
        if (needsWrite) {
          const success = await this.transport.compareAndSwap(row?.revision ?? null, desired);
          if (this.stopped) return;
          if (!success) {
            if (++conflicts >= 5)
              throw new Error("다른 기기의 기록과 동기화를 다시 시도해 주세요.");
            continue;
          }
        }
        this.journal.baseline = desired;
        this.journal.pending = this.journal.pending.filter(
          (op) => (desired.cloud.ack[op.writer] ?? 0) < op.sequence,
        );
        this.persist();
        this.emit({
          state: this.optimistic(),
          loaded: true,
          loadError: false,
          saveError: this.journal.pending.length > 0 && this.storageFailed,
          syncStatus: this.journal.pending.length ? "saving" : "synced",
        });
        if (!this.journal.pending.length) return;
      }
    } catch {
      if (!this.stopped)
        this.emit({ syncStatus: "error", saveError: true, loadError: !this.snapshot.loaded });
    }
  }
}
