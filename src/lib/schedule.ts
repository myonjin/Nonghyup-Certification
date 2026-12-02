import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { CATALOG } from "./catalog";
import { getSupabase } from "./supabase";

export const CALENDAR_CERTS = CATALOG.filter(
  (cert) =>
    (cert.points === 1.5 || cert.points === 0.5) &&
    cert.category !== "어학" &&
    cert.category !== "전문자격" &&
    cert.id !== "engineer" &&
    cert.id !== "professional-engineer",
);
export const CALENDAR_CERT_IDS = new Set(CALENDAR_CERTS.map((cert) => cert.id));

const dateOrNull = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();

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

export type EventKind = "registration" | "exam" | "result";

export const EVENT_LABEL: Record<EventKind, string> = {
  registration: "접수",
  exam: "시험",
  result: "발표",
};

export type ScheduleEvent = { row: ScheduleRow; kind: EventKind; start: string; end: string };

export function eventsOf(row: ScheduleRow): ScheduleEvent[] {
  const events: ScheduleEvent[] = [];
  if (row.reg_start) events.push({ row, kind: "registration", start: row.reg_start, end: row.reg_end ?? row.reg_start });
  if (row.exam_start) events.push({ row, kind: "exam", start: row.exam_start, end: row.exam_end ?? row.exam_start });
  if (row.result_date) events.push({ row, kind: "result", start: row.result_date, end: row.result_date });
  return events;
}

// Events that touch the given month, optionally for one certification, in date order.
export function eventsInMonth(rows: ScheduleRow[], year: number, month: number, certId?: string): ScheduleEvent[] {
  const prefix = `${year}-${String(month).padStart(2, "0")}`;
  return eventsInPeriod(rows, `${prefix}-01`, `${prefix}-31`, certId);
}

export function eventsInPeriod(rows: ScheduleRow[], first: string, last: string, certId?: string): ScheduleEvent[] {
  return rows
    .filter((row) => !certId || row.cert_id === certId)
    .flatMap(eventsOf)
    .filter((event) => event.start <= last && event.end >= first)
    .sort((a, b) => a.start.localeCompare(b.start) || a.kind.localeCompare(b.kind));
}

export function eventCoversDay(event: ScheduleEvent, iso: string): boolean {
  return event.start <= iso && iso <= event.end;
}
