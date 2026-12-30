import { z } from "zod";
import { getCert } from "./catalog";
import { parseIso } from "./kst";
import { SCHEDULE_COLUMNS, scheduleRowSchema, type ScheduleRow } from "./schedule";
import { getSupabase } from "./supabase";

export const revisionSchema = scheduleRowSchema.extend({
  review_note: z.string().nullable().optional(),
  origin: z.enum(["ingest", "manual"]),
  adapter_id: z.string().nullable(),
  status: z.enum(["pending", "approved", "rejected", "superseded"]),
  created_at: z.string(),
});
export type Revision = z.infer<typeof revisionSchema>;

const REVISION_COLUMNS = `${SCHEDULE_COLUMNS}, review_note, origin, adapter_id, status, created_at`;

export type RunRow = {
  id: string;
  adapter_id: string;
  started_at: string;
  status: string;
  fetched_count: number;
  staged_count: number;
  unchanged_count: number;
  message: string | null;
};

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error("서버 연결이 설정되지 않았습니다.");
  return supabase;
}

export type ReviewItem = { pending: Revision; current: Revision | null };

// Waiting revisions, each paired with the approved schedule it would replace.
export async function fetchReviewQueue(year: number | null): Promise<ReviewItem[]> {
  const supabase = client();
  let request = supabase
    .from("schedule_revisions")
    .select(REVISION_COLUMNS)
    .eq("status", "pending");
  if (year !== null) request = request.eq("year", year);
  const { data, error } = await request.order("created_at", { ascending: true }).limit(500);
  if (error) throw new Error(error.message);
  const pending = z.array(revisionSchema).parse(data);
  if (pending.length === 0) return [];
  const { data: approvedData, error: approvedError } = await supabase
    .from("schedule_revisions")
    .select(REVISION_COLUMNS)
    .eq("status", "approved")
    .in("cert_id", [...new Set(pending.map((p) => p.cert_id))])
    .in("year", [...new Set(pending.map((p) => p.year))]);
  if (approvedError) throw new Error(approvedError.message);
  const approved = z.array(revisionSchema).parse(approvedData);
  return pending.map((p) => ({
    pending: p,
    current:
      approved.find(
        (a) => a.cert_id === p.cert_id && a.year === p.year && a.round_key === p.round_key,
      ) ?? null,
  }));
}

export async function fetchRuns(): Promise<RunRow[]> {
  const { data, error } = await client()
    .from("ingestion_runs")
    .select(
      "id, adapter_id, started_at, status, fetched_count, staged_count, unchanged_count, message",
    )
    .order("started_at", { ascending: false })
    .limit(20);
  if (error) throw new Error(error.message);
  return (data ?? []) as RunRow[];
}

export async function approveRevision(id: string): Promise<void> {
  const { error } = await client().rpc("approve_schedule_revision", { _id: id });
  if (error) throw new Error(error.message);
}

export async function rejectRevision(input: { id: string; note: string }): Promise<void> {
  const { error } = await client().rpc("reject_schedule_revision", {
    _id: input.id,
    _note: input.note,
  });
  if (error) throw new Error(error.message);
}

const DIFF_FIELDS = [
  ["round_label", "회차"],
  ["reg_start", "접수 시작"],
  ["reg_end", "접수 마감"],
  ["exam_start", "시험 시작"],
  ["exam_end", "시험 종료"],
  ["result_date", "발표"],
  ["source_url", "출처"],
] as const satisfies readonly (readonly [keyof ScheduleRow, string])[];

export type DiffLine = {
  label: string;
  before: string | null;
  after: string | null;
  changed: boolean;
};

// Old value next to new value for every field; `before` is null when nothing is approved yet.
export function diffRevision(current: ScheduleRow | null, next: ScheduleRow): DiffLine[] {
  return DIFF_FIELDS.map(([field, label]) => {
    const before = current ? (current[field] ?? "") || null : null;
    const after = (next[field] ?? "") || null;
    return { label, before, after, changed: current !== null && before !== after };
  });
}

const optionalDate = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .refine((v) => v === null || parseIso(v) !== null, "날짜 형식이 올바르지 않습니다.");

export const manualScheduleSchema = z
  .object({
    certId: z.string().refine((id) => !!getCert(id), "자격을 선택하세요."),
    year: z.coerce.number().int().min(2000, "연도를 확인하세요.").max(2100, "연도를 확인하세요."),
    roundLabel: z.string().trim().max(120),
    regStart: optionalDate,
    regEnd: optionalDate,
    examStart: optionalDate,
    examEnd: optionalDate,
    resultDate: optionalDate,
    sourceUrl: z
      .string()
      .trim()
      .max(500)
      .regex(/^https:\/\/\S+$/, "출처는 https:// 로 시작하는 공식 페이지 주소여야 합니다."),
  })
  .superRefine((v, ctx) => {
    if (![v.regStart, v.regEnd, v.examStart, v.examEnd, v.resultDate].some(Boolean)) {
      ctx.addIssue({ code: "custom", message: "날짜를 하나 이상 입력하세요." });
    }
    if (v.regEnd && (!v.regStart || v.regEnd < v.regStart)) {
      ctx.addIssue({ code: "custom", message: "접수 마감일은 접수 시작일 이후여야 합니다." });
    }
    if (v.examEnd && (!v.examStart || v.examEnd < v.examStart)) {
      ctx.addIssue({ code: "custom", message: "시험 종료일은 시험 시작일 이후여야 합니다." });
    }
  });
export type ManualScheduleInput = z.input<typeof manualScheduleSchema>;

// The same round typed with different spacing must land on the same key.
export function roundKeyFromLabel(label: string): string {
  return label.replace(/\s+/g, "").toLowerCase().slice(0, 80) || "연간";
}

// Manual entries are saved as waiting revisions: they go public only after approval.
export async function registerManualSchedule(
  input: ManualScheduleInput,
  userId: string,
): Promise<void> {
  const parsed = manualScheduleSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "입력을 확인하세요.");
  const v = parsed.data;
  const { error } = await client()
    .from("schedule_revisions")
    .insert({
      cert_id: v.certId,
      year: v.year,
      round_key: roundKeyFromLabel(v.roundLabel),
      round_label: v.roundLabel,
      reg_start: v.regStart,
      reg_end: v.regEnd,
      exam_start: v.examStart,
      exam_end: v.examEnd,
      result_date: v.resultDate,
      source_url: v.sourceUrl,
      source_checked_at: new Date().toISOString(),
      origin: "manual",
      status: "pending",
      created_by: userId,
    });
  if (error) {
    throw new Error(
      error.code === "23505" ? "같은 내용의 일정이 이미 등록되어 있습니다." : error.message,
    );
  }
}
