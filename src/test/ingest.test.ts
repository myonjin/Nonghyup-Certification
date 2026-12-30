import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { diffRevision, manualScheduleSchema, roundKeyFromLabel } from "@/lib/admin-schedule";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { parseDataqDates, parseDataqSchedule } from "@/lib/ingest/dataq";
import { gradesInDescription, mapQnetItems, parseQnetPage } from "@/lib/ingest/qnet";
import { assertOfficialUrl } from "@/lib/ingest/types";
import { eventsInMonth, type ScheduleRow } from "@/lib/schedule";

describe("dataq schedule page", () => {
  const html = readFileSync("src/test/fixtures/dataq-schedule-2026.html", "utf8");
  const { records, warnings } = parseDataqSchedule(html);

  it("reads every catalog round from the saved 2026 page", () => {
    expect(warnings).toEqual([]);
    const count = (id: string) => records.filter((r) => r.certId === id).length;
    expect({
      adp: count("adp"),
      adsp: count("adsp"),
      sqlp: count("sqlp"),
      sqld: count("sqld"),
      dap: count("dap"),
      dasp: count("dasp"),
    }).toEqual({
      adp: 4,
      adsp: 4,
      sqlp: 2,
      sqld: 4,
      dap: 2,
      dasp: 2,
    });
    expect(count("bigdata-engineer")).toBe(4);
    expect(records).toHaveLength(22);
  });

  it("copies the dates exactly as published", () => {
    expect(records.find((r) => r.certId === "sqld" && r.roundKey === "61")).toMatchObject({
      year: 2026,
      roundLabel: "제61회",
      regStart: "2026-04-27",
      regEnd: "2026-05-01",
      examStart: "2026-05-31",
      examEnd: null,
      resultDate: "2026-06-19",
    });
    expect(records.find((r) => r.certId === "adp" && r.roundKey === "36-실기")).toMatchObject({
      regStart: "2026-03-30",
      regEnd: "2026-04-03",
      examStart: "2026-05-02",
      resultDate: "2026-05-29",
    });
  });

  it("refuses dates it cannot read instead of guessing", () => {
    expect(parseDataqDates("3.3~9", 2026)).toEqual({ start: "2026-03-03", end: "2026-03-09" });
    expect(parseDataqDates("12.28~1.3", 2026)).toEqual({ start: "2026-12-28", end: "2027-01-03" });
    expect(parseDataqDates("추후 공지", 2026)).toBeNull();
    expect(parseDataqDates("2.30", 2026)).toBeNull();
    expect(() => parseDataqSchedule("<html>changed</html>")).toThrow();
  });
});

describe("Q-Net schedule API", () => {
  it("maps grades and phases, and drops rounds whose plans disagree", () => {
    expect(gradesInDescription("국가기술자격 기사 (2026년도 제1회)")).toEqual(["engineer"]);
    expect(gradesInDescription("산업기사 (2026년도 제1회)")).toEqual(["industrial-engineer"]);
    const page = parseQnetPage({
      header: { resultCode: "00", resultMsg: "NORMAL SERVICE" },
      body: {
        totalCount: 3,
        items: [
          {
            description: "기사 (2026년도 제1회)",
            docRegStartDt: "20260112",
            docRegEndDt: "20260115",
            docExamStartDt: "20260207",
            docExamEndDt: "20260304",
            docPassDt: "20260311",
          },
          {
            description: "기술사 (2026년도 제138회)",
            docExamStartDt: "20260207",
            docPassDt: "20260318",
          },
          {
            description: "기술사 (2026년도 제138회)",
            docExamStartDt: "20260208",
            docPassDt: "20260318",
          },
        ],
      },
    });
    const { records, warnings } = mapQnetItems(page.items, 2026);
    expect(records).toEqual([
      expect.objectContaining({
        certId: "engineer",
        roundKey: "1-필기",
        regStart: "2026-01-12",
        regEnd: "2026-01-15",
        examStart: "2026-02-07",
        examEnd: "2026-03-04",
        resultDate: "2026-03-11",
      }),
    ]);
    expect(warnings).toHaveLength(1);
  });

  it("rejects an error response", () => {
    expect(() =>
      parseQnetPage({ header: { resultCode: "30", resultMsg: "SERVICE KEY IS NOT REGISTERED" } }),
    ).toThrow();
    expect(() => parseQnetPage("<xml/>")).toThrow();
  });
});

describe("ingestion safety", () => {
  it("only fetches official hosts over https", () => {
    expect(assertOfficialUrl("https://www.dataq.or.kr/www/accept/schedule.do").hostname).toBe(
      "www.dataq.or.kr",
    );
    expect(() => assertOfficialUrl("https://example.com/")).toThrow();
    expect(() => assertOfficialUrl("http://www.dataq.or.kr/")).toThrow();
    expect(() => assertOfficialUrl("https://www.dataq.or.kr.evil.com/")).toThrow();
    expect(() => assertOfficialUrl("https://169.254.169.254/")).toThrow();
  });

  it("accepts only the exact cron secret", () => {
    const secret = "a-long-random-cron-secret";
    expect(isAuthorizedCron(`Bearer ${secret}`, secret)).toBe(true);
    expect(isAuthorizedCron(`Bearer ${secret}x`, secret)).toBe(false);
    expect(isAuthorizedCron(null, secret)).toBe(false);
    expect(isAuthorizedCron("Bearer undefined", undefined)).toBe(false);
  });
});

describe("review", () => {
  const base: ScheduleRow = {
    id: "1",
    cert_id: "sqld",
    year: 2026,
    round_key: "61",
    round_label: "제61회",
    reg_start: "2026-04-27",
    reg_end: "2026-05-01",
    exam_start: "2026-05-31",
    exam_end: null,
    result_date: "2026-06-19",
    source_url: "https://www.dataq.or.kr/x",
    source_checked_at: "2026-01-01T00:00:00Z",
  };

  it("marks only the fields that changed between old and new", () => {
    const changed = diffRevision(base, { ...base, exam_start: "2026-06-07" }).filter(
      (l) => l.changed,
    );
    expect(changed).toEqual([
      { label: "시험 시작", before: "2026-05-31", after: "2026-06-07", changed: true },
    ]);
    expect(diffRevision(null, base).some((l) => l.changed)).toBe(false);
  });

  it("validates manual entries", () => {
    const ok = {
      certId: "sqld",
      year: 2026,
      roundLabel: "제61회",
      regStart: "",
      regEnd: "",
      examStart: "2026-05-31",
      examEnd: "",
      resultDate: "",
      sourceUrl: "https://www.dataq.or.kr/x",
    };
    expect(manualScheduleSchema.safeParse(ok).success).toBe(true);
    expect(manualScheduleSchema.safeParse({ ...ok, examStart: "" }).success).toBe(false);
    expect(
      manualScheduleSchema.safeParse({ ...ok, sourceUrl: "http://insecure.example" }).success,
    ).toBe(false);
    expect(manualScheduleSchema.safeParse({ ...ok, examStart: "2026-02-30" }).success).toBe(false);
    expect(manualScheduleSchema.safeParse({ ...ok, certId: "nope" }).success).toBe(false);
    expect(roundKeyFromLabel("제 61 회")).toBe(roundKeyFromLabel("제61회"));
  });

  it("places events in the months they touch", () => {
    expect(eventsInMonth([base], 2026, 5).map((e) => e.kind)).toEqual(["registration", "exam"]);
    expect(eventsInMonth([base], 2026, 4).map((e) => e.kind)).toEqual(["registration"]);
    expect(eventsInMonth([base], 2026, 6, "adp")).toEqual([]);
  });
});
