import { describe, expect, it, vi } from "vitest";
import { approveRevisions, needsRecheck } from "@/lib/admin-schedule";

describe("재확인이 필요한 일정", () => {
  it("검토 메모로 구별한다", () => {
    const note = (review_note: string | null) => needsRecheck({ review_note });
    expect(note("승인 전 공식 회차별 재확인 필요 · 참고 자료 https://example.com")).toBe(true);
    expect(note("[재확인] 기존 68회 → 67회 정정안. https://example.com")).toBe(true);
    expect(note("마감일 자료 불일치·2.5 이전 확인")).toBe(true);
    expect(note("[공고 대조] 공식 일정 대조 서류제출 4.30~5.14")).toBe(false);
    expect(note("시행계획 공고 사본 및 별첨 검토 발표 6.4 또는 6.11")).toBe(false);
    expect(note(null)).toBe(false);
    expect(needsRecheck({})).toBe(false);
  });
});

describe("모두 승인", () => {
  it("목록 순서대로 한 건씩 승인하고 진행을 알린다", async () => {
    const log: string[] = [];
    const progress = vi.fn();
    const result = await approveRevisions(["a", "b", "c"], progress, async (id) => {
      log.push(`${id} 시작`);
      await new Promise((resolve) => setTimeout(resolve, 1));
      log.push(`${id} 끝`);
    });
    expect(log).toEqual(["a 시작", "a 끝", "b 시작", "b 끝", "c 시작", "c 끝"]);
    expect(progress.mock.calls).toEqual([[1], [2], [3]]);
    expect(result).toEqual({ approved: ["a", "b", "c"], failed: 0, error: null });
  });

  it("한 건이 실패해도 나머지는 이어서 승인한다", async () => {
    const error = new Error("Revision is not waiting for review");
    const approve = vi.fn(async (id: string) => {
      if (id === "b") throw error;
    });
    const result = await approveRevisions(["a", "b", "c"], () => {}, approve);
    expect(approve).toHaveBeenCalledTimes(3);
    expect(result).toEqual({ approved: ["a", "c"], failed: 1, error });
  });

  it("인터넷이 끊기면 멈추고 남은 것을 모두 못 한 것으로 센다", async () => {
    const approve = vi.fn(async (id: string) => {
      if (id === "b") throw new TypeError("Failed to fetch");
    });
    const result = await approveRevisions(["a", "b", "c", "d"], () => {}, approve);
    expect(approve).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({ approved: ["a"], failed: 3 });
  });
});
