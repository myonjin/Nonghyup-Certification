import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CATALOG, getCert } from "@/lib/catalog";
import { describeCert } from "@/lib/cert-guide";
import { computeStanding, computeGain, isEligible } from "@/lib/level";
import {
  CALENDAR_CERTS,
  CALENDAR_CERT_IDS,
  firstCalendarDate,
  uniqueSessions,
  type ScheduleRow,
} from "@/lib/schedule";
import { parseIso } from "@/lib/kst";

describe("employee qualification rules", () => {
  it.each([
    ["cfp afpk cpb fp", 1.5],
    ["kicpa aicpa cma financial-manager accounting-1", 3],
    ["loan-officer-nh loan-officer-kbi credit-analyst-kbi credit-manager", 2],
    ["research-analyst investment-analyst-kr", 0.5],
    ["information-engineer bigdata-engineer ergonomics-engineer", 2],
    ["fund-adviser derivatives-adviser securities-adviser", 3],
    ["computer-1 fund-adviser linux-2 adsp sqld dasp arps", 4.5],
    ["fx-kbi-1 fx-kbi-2 intl-finance-kbi fx-nh", 1],
  ] as const)("scores %s", (ids, expected) => {
    expect(computeStanding(ids.split(" ")).points).toBe(expected);
    expect(computeStanding(ids.split(" ").reverse()).points).toBe(expected);
  });
  it("allows a second FX class without replacing the first", () => {
    expect(computeGain(["fx-kbi-1"], "fx-kbi-2")).toEqual({
      points: 0.5,
      levels: 5,
      reason: "full",
    });
  });
  it("requires an in-period language result", () => {
    const eligible = (acquired_on: string | null) =>
      isEligible({ cert_id: "toeic-800", acquired_on }, "2027-02-28");
    expect(eligible(null)).toBe(false);
    expect(eligible("2024-02-29")).toBe(false);
    expect(eligible("2024-03-01")).toBe(true);
    expect(eligible("2027-03-01")).toBe(false);
    expect(isEligible({ cert_id: "adsp", acquired_on: null })).toBe(true);
  });
  it("documents every entry", () => {
    expect(CATALOG.filter((c) => !describeCert(c))).toEqual([]);
    expect(getCert("mk-test")).toBeUndefined();
  });
});
describe("2027 calendar", () => {
  it("leaves language and national technical exams off", () => {
    const shown = (ids: string) => ids.split(" ").filter((id) => CALENDAR_CERT_IDS.has(id));
    expect(shown("toeic-800 toeic-600 jpt-650 jpt-550 hsk-5 hsk-4 phd proposal-master")).toEqual(
      [],
    );
    expect(
      shown(
        "professional-engineer engineer information-engineer bigdata-engineer ergonomics-engineer industrial-engineer",
      ),
    ).toEqual([]);
    expect(shown("sqld asset-manager realtor sqlp")).toHaveLength(4);
  });
  it("leaves exams worth 1.5 points or more off, except 여신심사역 and 신용분석사", () => {
    const kept = CALENDAR_CERTS.filter((cert) => cert.points >= 1.5).map((cert) => cert.id);
    expect(kept).toEqual(["loan-officer-kbi", "credit-analyst-kbi"]);
  });
  it("shows a TOEIC session once, but keeps rows whose dates differ", () => {
    const session = (cert_id: string, round_label: string, reg_end: string) =>
      ({ cert_id, round_label, reg_start: "2026-11-30", reg_end }) as ScheduleRow;
    const rows = [
      session("toeic-800", "제587회", "2027-01-04"),
      session("toeic-600", "제587회", "2027-01-04"),
      session("toeic-600", "제588회", "2027-01-18"),
      session("toeic-800", "제588회", "2027-01-19"),
      session("sqld", "제587회", "2027-01-04"),
    ];
    expect(uniqueSessions(rows)).toEqual([rows[0], rows[2], rows[3], rows[4]]);
  });
  it("includes the full CBT interval across months", () => {
    const row = {
      reg_start: "2027-01-18",
      reg_end: "2027-01-21",
      exam_start: "2027-02-12",
      exam_end: "2027-03-02",
      result_date: "2027-03-10",
    } as ScheduleRow;
    expect(firstCalendarDate(row, "2027-03")).toBe("2027-03-01");
    expect(firstCalendarDate(row, "2027-02-28")).toBe("2027-02-28");
    expect(firstCalendarDate(row, "2027-03-03")).toBeUndefined();
    expect(firstCalendarDate(row, "2027-03-10")).toBe("2027-03-10");
    expect(firstCalendarDate(row, "2027-01-21")).toBe("2027-01-21");
  });
  it("stages unique reviewable rows with valid KST dates", () => {
    const sql = readFileSync("supabase/migrations/20261230000300_schedule_2027_review.sql", "utf8");
    const rows = sql.split("\n").filter((line) => line.startsWith("  ('"));
    const keys = new Set<string>();
    for (const line of rows) {
      const [cert, round] = line.match(/^ {2}\('([^']+)', 2027, '([^']+)'/)!.slice(1);
      expect(getCert(cert!)).toBeDefined();
      keys.add(cert + ":" + round);
      expect(line).toContain("'manual', 'pending'");
      expect(line).toContain("'https://");
      const dates = [...line.matchAll(/'(\d{4}-\d{2}-\d{2})'/g)].map((m) => m[1]!);
      expect(dates.length).toBeGreaterThanOrEqual(3);
      expect(dates.every((date) => parseIso(date))).toBe(true);
      expect(dates).toEqual([...dates].sort());
    }
    expect(keys.size).toBe(97);
    expect(rows.length).toBe(keys.size);
  });
});
