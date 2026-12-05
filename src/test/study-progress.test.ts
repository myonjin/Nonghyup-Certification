import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  emptyStudyState,
  parseStudyState,
  serializeStudyState,
  useStudyProgress,
  type StudyState,
} from "@/lib/study-progress";
import type { QuizQuestion } from "@/lib/quiz";

const questions: QuizQuestion[] = [
  {
    id: "a",
    question_no: 1,
    prompt: "A",
    choices: ["yes", "no"],
    answer_index: 0,
    explanation: "A explanation",
  },
  {
    id: "b",
    question_no: 2,
    prompt: "B",
    choices: ["yes", "no"],
    answer_index: 1,
    explanation: "B explanation",
  },
];
const saved: StudyState = {
  records: {
    a: {
      choice: 1,
      correct: false,
      attempts: 2,
      wrongAttempts: 1,
      bookmarked: true,
      updatedAt: "2026-12-05T10:00:00Z",
    },
    b: {
      choice: null,
      correct: null,
      attempts: 0,
      wrongAttempts: 0,
      bookmarked: true,
      updatedAt: "2026-12-05T10:00:00Z",
    },
  },
  round: { ids: ["a", "b"], answers: [1], choice: 1, checked: true, label: "전체 새로 풀기" },
};
function mutateStored(
  change: (data: {
    version: number;
    fingerprints: Record<string, string>;
    state: StudyState;
  }) => void,
) {
  const data = JSON.parse(serializeStudyState(saved, questions));
  change(data);
  return JSON.stringify(data);
}

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("durable study records", () => {
  it("restores last checked answer, attempts, and bookmark-only questions", () => {
    expect(parseStudyState(serializeStudyState(saved, questions), questions)).toEqual(saved);
    const choosing = { ...saved, round: { ...saved.round!, checked: false, choice: 0 } };
    expect(parseStudyState(serializeStudyState(choosing, questions), questions)).toEqual(choosing);
  });
  it("discards malformed data without throwing and rejects unsupported formats", () => {
    for (const input of [
      null,
      "not json",
      "null",
      "[]",
      '{"version":2}',
      '{"version":1,"state":{}}',
    ]) {
      expect(parseStudyState(input, questions)).toEqual(emptyStudyState());
    }
  });
  it("drops changed or removed questions and invalidates their in-progress round", () => {
    const raw = serializeStudyState(saved, questions);
    const changed = questions.map((q) => (q.id === "a" ? { ...q, answer_index: 1 } : q));
    expect(parseStudyState(raw, changed)).toEqual({
      records: { b: saved.records["b"] },
      round: null,
    });
    expect(parseStudyState(raw, questions.slice(1))).toEqual({
      records: { b: saved.records["b"] },
      round: null,
    });
    expect(
      parseStudyState(
        raw,
        questions.map((q) => ({ ...q, explanation: "new explanation" })),
      ),
    ).toEqual(saved);
  });
  it("rejects invalid choices and inconsistent rounds while retaining valid records", () => {
    const cases: ((data: { state: StudyState }) => void)[] = [
      (data) => {
        data.state.round!.ids = ["a", "a"];
      },
      (data) => {
        data.state.round!.answers = [8];
      },
      (data) => {
        data.state.round!.choice = 0;
      },
      (data) => {
        data.state.round!.answers = [];
      },
      (data) => {
        data.state.round!.ids = ["missing"];
      },
    ];
    for (const change of cases) {
      expect(parseStudyState(mutateStored(change), questions)).toEqual({
        records: saved.records,
        round: null,
      });
    }
    const invalidRecord = mutateStored((data) => {
      data.state.records["a"]!.choice = 99;
    });
    expect(parseStudyState(invalidRecord, questions).records).toEqual({ b: saved.records["b"] });
  });
  it("saves updates, restores after remount, and keeps account keys isolated", async () => {
    const initial = renderHook(({ key }) => useStudyProgress(key, questions), {
      initialProps: { key: "account-one" },
    });
    await waitFor(() => expect(initial.result.current.loaded).toBe(true));
    act(() => initial.result.current.update(saved));
    await waitFor(() => expect(localStorage.getItem("account-one")).not.toBeNull());
    initial.unmount();
    const restored = renderHook(({ key }) => useStudyProgress(key, questions), {
      initialProps: { key: "account-one" },
    });
    await waitFor(() => expect(restored.result.current.state).toEqual(saved));
    restored.rerender({ key: "account-two" });
    await waitFor(() => expect(restored.result.current.loaded).toBe(true));
    expect(restored.result.current.state).toEqual(emptyStudyState());
    expect(parseStudyState(localStorage.getItem("account-one"), questions)).toEqual(saved);
    restored.unmount();
  });
  it("does not overwrite saved data while reading and reports blocked storage without losing the current session", async () => {
    localStorage.setItem("read-only", serializeStudyState(saved, questions));
    const writing = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const hook = renderHook(() => useStudyProgress("read-only", questions));
    await waitFor(() => expect(hook.result.current.state).toEqual(saved));
    expect(writing).not.toHaveBeenCalled();
    act(() => hook.result.current.update((previous) => ({ ...previous, round: null })));
    await waitFor(() => expect(hook.result.current.saveError).toBe(true));
    expect(hook.result.current.state.round).toBeNull();
    expect(hook.result.current.state.records).toEqual(saved.records);
    hook.unmount();
  });
  it("keeps a failed storage read visible instead of claiming an empty state was saved", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const hook = renderHook(() => useStudyProgress("unavailable", questions));
    await waitFor(() => expect(hook.result.current.loaded).toBe(true));
    expect(hook.result.current.saveError).toBe(true);
    expect(hook.result.current.state).toEqual(emptyStudyState());
    hook.unmount();
  });
});
