import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { CATALOG, getCert, type Category } from "./catalog";
import { getSupabase } from "./supabase";

/**
 * 달력에 올리는 시험. 1점 이하 자격만 올리고, 1.5점 가운데 은행 업무 자격인 여신심사역과 신용분석사는 남긴다.
 * 학위와 사내제안은 시험일이 없고, 어학과 국가기술자격(기술사·기사·산업기사)은 점수와 관계없이 뺐다.
 * 점수 계산과 자격 등록에는 영향이 없다.
 */
const OFF_CALENDAR: readonly Category[] = ["학위", "사내제안", "어학", "국가기술"];
const KEPT_ON_CALENDAR = ["loan-officer-kbi", "credit-analyst-kbi"];
export const CALENDAR_CERTS = CATALOG.filter(
  (cert) =>
    KEPT_ON_CALENDAR.includes(cert.id) ||
    (cert.points < 1.5 && !OFF_CALENDAR.includes(cert.category)),
);
export const CALENDAR_CERT_IDS = new Set(CALENDAR_CERTS.map((cert) => cert.id));

// One test session can qualify for either language score band.
export function scheduleId(id: string) {
  return id === "toeic-600" ? "toeic-800" : id;
}
export function scheduleTitle(id: string) {
  return scheduleId(id) === "toeic-800" ? "TOEIC 정기시험" : (getCert(id)?.name ?? id);
}
// The same session is stored once per score band. Show it once, unless the saved dates differ.
export function uniqueSessions(rows: readonly ScheduleRow[]): ScheduleRow[] {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = [
      scheduleId(row.cert_id),
      row.round_label,
      row.reg_start,
      row.reg_end,
      row.exam_start,
      row.exam_end,
      row.result_date,
    ].join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const dateOrNull = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable();

export const scheduleRowSchema = z.object({
  id: z.string(),
  cert_id: z.string(),
  year: z.number(),
  round_key: z.string(),
  round_label: z.string(),
  reg_start: dateOrNull,
  reg_end: dateOrNull,
  exam_start: dateOrNull,
  exam_end: dateOrNull,
  result_date: dateOrNull,
  source_url: z.string(),
  source_checked_at: z.string(),
});
export type ScheduleRow = z.infer<typeof scheduleRowSchema>;

export const SCHEDULE_COLUMNS =
  "id, cert_id, year, round_key, round_label, reg_start, reg_end, exam_start, exam_end, result_date, source_url, source_checked_at";

export type ScheduleResult = { configured: boolean; rows: ScheduleRow[]; failed: boolean };

// Approved revisions for a year and its neighbours (a round can spill across New Year).
export function approvedScheduleQuery(year: number) {
  return queryOptions({
    queryKey: ["schedule", "approved", year],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<ScheduleResult> => {
      const supabase = getSupabase();
      if (!supabase) return { configured: false, rows: [], failed: false };
      const { data, error } = await supabase
        .from("schedule_revisions")
        .select(SCHEDULE_COLUMNS)
        .eq("status", "approved")
        .in("cert_id", [...CALENDAR_CERT_IDS])
        .gte("year", year - 1)
        .lte("year", year + 1)
        .order("exam_start", { ascending: true, nullsFirst: false })
        .limit(2000);
      if (error) return { configured: true, rows: [], failed: true };
      const rows = z.array(scheduleRowSchema).safeParse(data);
      return { configured: true, rows: rows.success ? rows.data : [], failed: !rows.success };
    },
  });
}

export type RegistrationStatus = "upcoming" | "open" | "always" | "closed";

/** 지금 접수할 수 있는지. 공고에 없는 날짜는 짐작하지 않고 null을 준다. */
export function registrationStatus(row: ScheduleRow, today: string): RegistrationStatus | null {
  if (row.reg_end && row.reg_end < today) return "closed";
  if (!row.reg_start) return null;
  if (row.reg_start > today) return "upcoming";
  if (row.reg_end) return "open";
  // 마감일도 시험일도 없는 것은 접수를 시작하면 계속 받는 상시시험이다 (컴퓨터활용능력)
  return row.exam_start ? null : "always";
}

/** 연간 목록을 늘어놓는 방법 */
export const SCHEDULE_SORTS = [
  ["deadline", "마감 임박순"],
  ["exam", "시험 빠른순"],
  ["points", "점수 높은순"],
] as const;
export type ScheduleSort = (typeof SCHEDULE_SORTS)[number][0];

type DateOf = (row: ScheduleRow) => string | null;

/** 남은 날은 가까운 것부터, 날짜가 없으면 그다음, 지난 날은 최근 것부터 맨 뒤에 둔다. */
function compareUpcoming(a: string | null, b: string | null, today: string): number {
  const group = (date: string | null) => (date === null ? 1 : date < today ? 2 : 0);
  const order = group(a) - group(b);
  if (order || a === null || b === null) return order;
  return a < today ? b.localeCompare(a) : a.localeCompare(b);
}

export function sortSessions(
  rows: readonly ScheduleRow[],
  sort: ScheduleSort,
  today: string,
): ScheduleRow[] {
  const exam: DateOf = (row) => row.exam_end ?? row.exam_start;
  // 마감일을 몰라도 시험이 지났으면 끝난 것으로 본다
  const deadline: DateOf = (row) => {
    const examDate = exam(row);
    return row.reg_end ?? (examDate && examDate < today ? examDate : null);
  };
  const over = (row: ScheduleRow) => Number((deadline(row) ?? today) < today);
  const points = (row: ScheduleRow) => getCert(row.cert_id)?.points ?? 0;

  return [...rows].sort((a, b) => {
    const byDeadline = compareUpcoming(deadline(a), deadline(b), today);
    const byExam = compareUpcoming(exam(a), exam(b), today);
    const byPoints = points(b) - points(a);
    if (sort === "exam") return byExam || byDeadline || byPoints;
    if (sort === "points") return over(a) - over(b) || byPoints || byDeadline || byExam;
    return byDeadline || byExam || byPoints;
  });
}

export type EventKind = "registration" | "exam" | "result";

export const EVENT_LABEL: Record<EventKind, string> = {
  registration: "접수",
  exam: "시험",
  result: "발표",
};

export type ScheduleEvent = { row: ScheduleRow; kind: EventKind; start: string; end: string };

export function eventsOf(row: ScheduleRow): ScheduleEvent[] {
  const events: ScheduleEvent[] = [];
  if (row.reg_start)
    events.push({
      row,
      kind: "registration",
      start: row.reg_start,
      end: row.reg_end ?? row.reg_start,
    });
  if (row.exam_start)
    events.push({ row, kind: "exam", start: row.exam_start, end: row.exam_end ?? row.exam_start });
  if (row.result_date)
    events.push({ row, kind: "result", start: row.result_date, end: row.result_date });
  return events;
}

// Events that touch the given month, optionally for one certification, in date order.
export function eventsInMonth(
  rows: ScheduleRow[],
  year: number,
  month: number,
  certId?: string,
): ScheduleEvent[] {
  const prefix = `${year}-${String(month).padStart(2, "0")}`;
  return eventsInPeriod(rows, `${prefix}-01`, `${prefix}-31`, certId);
}

export function eventsInPeriod(
  rows: ScheduleRow[],
  first: string,
  last: string,
  certId?: string,
): ScheduleEvent[] {
  return rows
    .filter((row) => !certId || row.cert_id === certId)
    .flatMap(eventsOf)
    .filter((event) => event.start <= last && event.end >= first)
    .sort((a, b) => a.start.localeCompare(b.start) || a.kind.localeCompare(b.kind));
}

export function eventCoversDay(event: ScheduleEvent, iso: string): boolean {
  return event.start <= iso && iso <= event.end;
}

// Match an ISO day, month or year. Registration is marked only at its endpoints.
export function firstCalendarDate(row: ScheduleRow, period: string): string | undefined {
  const first =
    period.length === 5 ? period + "01-01" : period.length === 7 ? period + "-01" : period;
  const exam =
    row.exam_start && row.exam_start < first && row.exam_end && row.exam_end >= first
      ? first
      : row.exam_start;
  return [row.reg_start, row.reg_end, exam, row.result_date]
    .filter((value): value is string => !!value && value.startsWith(period))
    .sort()[0];
}
