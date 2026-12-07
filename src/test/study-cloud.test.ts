import { describe, expect, it } from "vitest";
import type { QuizQuestion } from "@/lib/quiz";
import { emptyStudyState, serializeStudyState, type StudyState } from "@/lib/study-progress";
import {
  StudySyncController,
  decodeStudyPayload,
  type StudyCloudRow,
  type StudyPayload,
  type StudyTransport,
} from "@/lib/study-cloud";

const questions: QuizQuestion[] = [
  {
    id: "a",
    question_no: 1,
    prompt: "A",
    choices: ["yes", "no"],
    answer_index: 0,
    explanation: "A",
  },
  {
    id: "b",
    question_no: 2,
    prompt: "B",
    choices: ["yes", "no"],
    answer_index: 1,
    explanation: "B",
  },
];
const storage = () => {
  const rows = new Map<string, string>();
  return {
    getItem: (key: string) => rows.get(key) ?? null,
    setItem: (key: string, value: string) => {
      rows.set(key, value);
    },
  };
};
function server() {
  let row: StudyCloudRow | null = null;
  let failure = false;
  let loseAck = false;
  let conflict: (() => void) | null = null;
  const transport: StudyTransport = {
    async read() {
      if (failure) throw Error("offline");
      return structuredClone(row);
    },
    async compareAndSwap(revision, payload) {
      if (failure) throw Error("offline");
      if (conflict) {
        const effect = conflict;
        conflict = null;
        effect();
        return false;
      }
      if (revision !== (row?.revision ?? null)) return false;
      row = { revision: (revision ?? 0) + 1, payload: structuredClone(payload) };
      if (loseAck) {
        loseAck = false;
        throw Error("response lost after commit");
      }
      return true;
    },
  };
  return {
    transport,
    get row() {
      return row;
    },
    setOffline(value: boolean) {
      failure = value;
    },
    loseNextAck() {
      loseAck = true;
    },
    conflictOnce(effect: () => void) {
      conflict = effect;
    },
    setRow(payload: StudyPayload, revision: number) {
      row = { payload, revision };
    },
  };
}
function answered(
  state: StudyState,
  id: string,
  choice: number,
  at = "2026-12-06T00:00:01Z",
): StudyState {
  const before = state.records[id];
  const correct = questions.find((q) => q.id === id)!.answer_index === choice;
  return {
    ...state,
    records: {
      ...state.records,
      [id]: {
        choice,
        correct,
        attempts: (before?.attempts ?? 0) + 1,
        wrongAttempts: (before?.wrongAttempts ?? 0) + Number(!correct),
        bookmarked: before?.bookmarked ?? false,
        updatedAt: at,
      },
    },
  };
}
async function settled(controller: StudySyncController) {
  for (let i = 0; i < 30; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (!["saving", "loading"].includes(controller.getSnapshot().syncStatus)) return;
  }
  throw Error("did not settle");
}

describe("account study synchronization", () => {
  it("loads the remote state in a second browser and refetches later clean changes", async () => {
    const db = server();
    const one = new StudySyncController("account", questions, storage(), db.transport);
    await one.start();
    one.update((state) => answered(state, "a", 1));
    await settled(one);
    const two = new StudySyncController("account", questions, storage(), db.transport);
    await two.start();
    expect(two.getSnapshot().state.records["a"]?.attempts).toBe(1);
    one.update((state) => answered(state, "b", 1));
    await settled(one);
    await two.start();
    expect(two.getSnapshot().state.records["b"]?.correct).toBe(true);
    expect(two.getSnapshot().syncStatus).toBe("synced");
  });
  it("merges stale clients by delta and preserves untouched bookmarks and rounds", async () => {
    const db = server();
    const one = new StudySyncController("account", questions, storage(), db.transport);
    const two = new StudySyncController("account", questions, storage(), db.transport);
    await Promise.all([one.start(), two.start()]);
    one.update((state) => ({
      ...answered(state, "a", 1),
      round: { ids: ["a", "b"], answers: [1], checked: false, choice: null, label: "전체" },
    }));
    await settled(one);
    two.update((state) => ({
      ...state,
      records: {
        b: {
          choice: null,
          correct: null,
          attempts: 0,
          wrongAttempts: 0,
          bookmarked: true,
          updatedAt: "2026-12-06T00:00:02Z",
        },
      },
    }));
    await settled(two);
    let result = decodeStudyPayload(db.row!.payload, questions).state;
    expect(result.records["a"]?.attempts).toBe(1);
    expect(result.records["b"]?.bookmarked).toBe(true);
    expect(result.round?.answers).toEqual([1]);
    one.update((state) => answered(state, "a", 0, "2026-12-06T00:00:03Z"));
    two.update((state) => answered(state, "a", 1, "2026-12-06T00:00:04Z"));
    await Promise.all([settled(one), settled(two)]);
    result = decodeStudyPayload(db.row!.payload, questions).state;
    expect(result.records["a"]).toMatchObject({ attempts: 3, wrongAttempts: 2, choice: 1 });
    expect(result.records["b"]?.bookmarked).toBe(true);
  });
  it("migrates same-account legacy once and merges repeated historical counters with max", async () => {
    const db = server(),
      local = storage();
    const old = answered(emptyStudyState(), "a", 1);
    local.setItem("account", serializeStudyState(old, questions));
    const one = new StudySyncController("account", questions, local, db.transport);
    await one.start();
    one.stop();
    const two = new StudySyncController("account", questions, local, db.transport);
    await two.start();
    two.stop();
    const copiedOld = storage();
    copiedOld.setItem("account", serializeStudyState(old, questions));
    await new StudySyncController("account", questions, copiedOld, db.transport).start();
    expect(decodeStudyPayload(db.row!.payload, questions).state.records["a"]?.attempts).toBe(1);
    const guestOnly = storage();
    guestOnly.setItem("guest", serializeStudyState(answered(old, "b", 1), questions));
    const account = new StudySyncController(
      "different-account",
      questions,
      guestOnly,
      server().transport,
    );
    await account.start();
    expect(account.getSnapshot().state).toEqual(emptyStudyState());
  });
  it("keeps pending answers through offline reload and deduplicates an unknown successful write", async () => {
    const db = server(),
      local = storage();
    const one = new StudySyncController("account", questions, local, db.transport);
    await one.start();
    db.loseNextAck();
    one.update((state) => answered(state, "a", 1));
    await settled(one);
    expect(one.getSnapshot().syncStatus).toBe("error");
    one.stop();
    db.setOffline(true);
    const offline = new StudySyncController("account", questions, local, db.transport);
    await offline.start();
    expect(offline.getSnapshot()).toMatchObject({
      loaded: false,
      loadError: true,
      syncStatus: "error",
    });
    db.setOffline(false);
    await offline.start();
    expect(offline.getSnapshot().state.records["a"]?.attempts).toBe(1);
    expect(offline.getSnapshot().syncStatus).toBe("synced");
    db.setOffline(true);
    offline.update((state) => answered(state, "a", 0, "2026-12-06T00:00:05Z"));
    await settled(offline);
    offline.stop();
    db.setOffline(false);
    const restored = new StudySyncController("account", questions, local, db.transport);
    await restored.start();
    expect(restored.getSnapshot().state.records["a"]).toMatchObject({
      attempts: 2,
      wrongAttempts: 1,
      correct: true,
    });
  });
  it("serializes rapid local updates and reloads after an initial creation race", async () => {
    const db = server();
    const one = new StudySyncController("account", questions, storage(), db.transport);
    await one.start();
    db.conflictOnce(() =>
      db.setRow(
        {
          ...JSON.parse(serializeStudyState(answered(emptyStudyState(), "b", 1), questions)),
          cloud: { ack: {}, answers: {}, bookmarks: {}, roundAt: "" },
        },
        1,
      ),
    );
    one.update((state) => answered(state, "a", 1));
    one.update((state) => answered(state, "a", 0));
    one.update((state) => answered(state, "a", 1));
    await settled(one);
    expect(one.getSnapshot().state.records["a"]?.attempts).toBe(3);
    expect(one.getSnapshot().state.records["b"]?.attempts).toBe(1);
  });
  it("recovers malformed nested journal entries without a crash and preserves the raw journal", async () => {
    const db = server(),
      local = storage();
    const backup = answered(emptyStudyState(), "b", 1);
    local.setItem("account", serializeStudyState(backup, questions));
    const envelope = JSON.parse(serializeStudyState(emptyStudyState(), questions));
    const corrupt = JSON.stringify({
      version: 1,
      baseline: envelope,
      pending: [
        {
          writer: "broken-writer",
          sequence: 1,
          kind: "delta",
          at: "2026-12-06T00:00:01Z",
          records: {
            a: {
              before: null,
              after: { attempts: "invalid" },
              fingerprint: envelope.fingerprints.a,
            },
          },
        },
      ],
    });
    local.setItem("account:cloud-journal-v1", corrupt);
    const recovered = new StudySyncController("account", questions, local, db.transport);
    expect(recovered.getSnapshot().saveError).toBe(true);
    expect(local.getItem("account:cloud-journal-v1")).toBe(corrupt);
    await recovered.start();
    expect(recovered.getSnapshot().syncStatus).toBe("synced");
    expect(local.getItem("account:cloud-journal-v1:recovery")).toBe(corrupt);
    const result = decodeStudyPayload(db.row!.payload, questions).state;
    expect(result.records["b"]?.attempts).toBe(1);
    expect(result.records["a"]).toBeUndefined();
  });
  it("drops a pending round when its question content changed without reuploading stale answers", async () => {
    const db = server(),
      local = storage();
    const one = new StudySyncController("account", questions, local, db.transport);
    await one.start();
    one.update((state) => answered(state, "b", 1));
    await settled(one);
    db.setOffline(true);
    one.update((state) => ({
      ...answered(state, "a", 1),
      round: { ids: ["a", "b"], answers: [1], checked: false, choice: null, label: "전체" },
    }));
    await settled(one);
    one.stop();
    const revised = questions.map((q) => (q.id === "a" ? { ...q, prompt: "A revised" } : q));
    const restored = new StudySyncController("account", revised, local, db.transport);
    expect(restored.getSnapshot().state.round).toBeNull();
    expect(restored.getSnapshot().state.records["a"]).toBeUndefined();
    db.setOffline(false);
    await restored.start();
    const result = decodeStudyPayload(db.row!.payload, revised).state;
    expect(result.round).toBeNull();
    expect(result.records["a"]).toBeUndefined();
    expect(result.records["b"]?.attempts).toBe(1);
    expect(restored.getSnapshot().syncStatus).toBe("synced");
  });
  it("never enables edits after a failed initial remote read and ignores stopped-account responses", async () => {
    const db = server();
    db.setOffline(true);
    const one = new StudySyncController("account", questions, storage(), db.transport);
    await one.start();
    one.update((state) => answered(state, "a", 1));
    expect(one.getSnapshot().state.records).toEqual({});
    let resolve: ((row: StudyCloudRow | null) => void) | undefined;
    const pending = new StudySyncController("old-account", questions, storage(), {
      read: () =>
        new Promise((done) => {
          resolve = done;
        }),
      compareAndSwap: async () => true,
    });
    let changes = 0;
    pending.subscribe(() => changes++);
    const request = pending.start();
    pending.stop();
    const count = changes;
    resolve!(null);
    await request;
    expect(changes).toBe(count);
  });
});
