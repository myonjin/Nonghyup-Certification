import { describe, expect, it } from "vitest";
import { daysUntil } from "@/lib/kst";
import { registrationStatus, sortSessions, type ScheduleRow } from "@/lib/schedule";

const TODAY = "2027-06-10";

function session(cert_id: string, dates: Partial<ScheduleRow>): ScheduleRow {
  return {
    id: `${cert_id}:${dates.reg_start ?? dates.exam_start ?? ""}`,
    cert_id,
    year: 2027,
    round_key: "1",
    round_label: "",
    reg_start: null,
    reg_end: null,
    exam_start: null,
    exam_end: null,
    result_date: null,
    source_url: "https://example.com",
    source_checked_at: "2027-01-01T00:00:00Z",
    ...dates,
  };
}

const open = session("fp", {
  reg_start: "2027-06-08",
  reg_end: "2027-06-22",
  exam_start: "2027-07-24",
});
const soon = session("asset-manager", {
  reg_start: "2027-06-14",
  reg_end: "2027-06-18",
  exam_start: "2027-09-05",
});
const best = session("loan-officer-kbi", {
  reg_start: "2027-07-27",
  reg_end: "2027-08-03",
  exam_start: "2027-09-04",
});
const always = session("computer-1", { reg_start: "2027-01-04" });
const closedLately = session("accounting-1", {
  reg_start: "2027-06-01",
  reg_end: "2027-06-08",
  exam_start: "2027-06-26",
});
const closedLongAgo = session("credit-analyst-kbi", {
  reg_start: "2027-01-12",
  reg_end: "2027-01-19",
  exam_start: "2027-02-20",
});
const rows = [closedLongAgo, best, always, closedLately, soon, open];
const order = (sort: Parameters<typeof sortSessions>[1]) =>
  sortSessions(rows, sort, TODAY).map((row) => row.cert_id);

describe("연간 목록의 순서", () => {
  it("마감 임박순은 남은 마감이 가까운 것부터, 상시, 지난 것(최근에 끝난 것부터) 순서다", () => {
    expect(order("deadline")).toEqual([
      "asset-manager",
      "fp",
      "loan-officer-kbi",
      "computer-1",
      "accounting-1",
      "credit-analyst-kbi",
    ]);
  });

  it("시험 빠른순은 접수가 끝났어도 아직 안 본 시험을 앞에 둔다", () => {
    expect(order("exam")).toEqual([
      "accounting-1",
      "fp",
      "loan-officer-kbi",
      "asset-manager",
      "computer-1",
      "credit-analyst-kbi",
    ]);
  });

  it("점수 높은순은 접수할 수 있는 것끼리 점수로 늘어놓고, 끝난 것은 뒤에 둔다", () => {
    expect(order("points")).toEqual([
      "loan-officer-kbi", // 1.5점
      "computer-1", // 1점
      "asset-manager", // 0.5점, 마감이 더 가깝다
      "fp",
      "credit-analyst-kbi", // 1.5점이지만 끝났다
      "accounting-1",
    ]);
  });

  it("원래 목록은 바꾸지 않는다", () => {
    const before = [...rows];
    sortSessions(rows, "points", TODAY);
    expect(rows).toEqual(before);
  });
});

describe("접수 상태", () => {
  it("시작일과 마감일을 접수 기간에 넣는다", () => {
    expect(registrationStatus(open, "2027-06-07")).toBe("upcoming");
    expect(registrationStatus(open, "2027-06-08")).toBe("open");
    expect(registrationStatus(open, "2027-06-22")).toBe("open");
    expect(registrationStatus(open, "2027-06-23")).toBe("closed");
  });

  it("마감일이 없으면 시작한 날부터 상시 접수다", () => {
    expect(registrationStatus(always, "2027-01-03")).toBe("upcoming");
    expect(registrationStatus(always, TODAY)).toBe("always");
  });

  it("접수 날짜를 모르면 상태를 지어내지 않는다", () => {
    expect(registrationStatus(session("cra", { exam_start: "2027-08-14" }), TODAY)).toBeNull();
    // 접수를 시작했고 시험일도 있는데 마감일만 모르면 "상시"가 아니다
    const noDeadline = session("cra", { reg_start: "2027-06-01", exam_start: "2027-08-14" });
    expect(registrationStatus(noDeadline, TODAY)).toBeNull();
  });
});

it("남은 날을 달력 날짜로 센다", () => {
  expect(daysUntil("2027-06-10", TODAY)).toBe(0);
  expect(daysUntil("2027-07-01", TODAY)).toBe(21);
  expect(daysUntil("2028-01-01", "2027-12-31")).toBe(1);
});
