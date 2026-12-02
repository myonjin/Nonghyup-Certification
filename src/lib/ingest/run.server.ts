import { createClient } from "@supabase/supabase-js";
import { getCert } from "../catalog";
import { kstToday, parseIso } from "../kst";
import { DEFAULT_SUPABASE_URL } from "../supabase";
import { ADAPTERS } from "./registry";
import { assertOfficialUrl, type ScheduleAdapter, type StagedSchedule } from "./types";

export type AdapterSummary = {
  adapter: string;
  status: "ok" | "skipped" | "error";
  fetched: number;
  staged: number;
  unchanged: number;
  message?: string;
};

type Env = Record<string, string | undefined>;

const FETCH_TIMEOUT_MS = 20_000;
const MAX_BODY_CHARS = 5_000_000;

async function fetchOfficial(url: string): Promise<string> {
  const target = assertOfficialUrl(url);
  const response = await fetch(target, {
    // A redirect could lead off the allowlist, so it counts as a failure.
    redirect: "error",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { accept: "application/json, text/html;q=0.9", "user-agent": "promotion-quest-schedule-bot/1.0" },
  });
  if (!response.ok) throw new Error(`${target.hostname} responded ${response.status}`);
  const text = await response.text();
  if (text.length > MAX_BODY_CHARS) throw new Error(`${target.hostname} response too large`);
  return text;
}

function isValidRecord(r: StagedSchedule): boolean {
  if (!getCert(r.certId)) return false;
  const dates = [r.regStart, r.regEnd, r.examStart, r.examEnd, r.resultDate];
  if (dates.every((d) => d === null)) return false;
  if (dates.some((d) => d !== null && !parseIso(d))) return false;
  return /^https:\/\//.test(r.sourceUrl) && r.roundKey.length > 0;
}

// Secrets must never reach the run log.
function safeMessage(error: unknown, env: Env): string {
  let text = error instanceof Error ? error.message : String(error);
  for (const name of ["DATA_GO_KR_SERVICE_KEY", "SUPABASE_SERVICE_ROLE_KEY", "CRON_SECRET"]) {
    const value = env[name];
    if (value) text = text.split(value).join("***").split(encodeURIComponent(value)).join("***");
  }
  return text.slice(0, 500);
}

export async function runIngestion(env: Env, adapters: ScheduleAdapter[] = ADAPTERS): Promise<AdapterSummary[]> {
  const url = env["SUPABASE_URL"] || DEFAULT_SUPABASE_URL;
  const serviceKey = env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !serviceKey) throw new Error("not_configured");
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const year = kstToday().year;
  const summaries: AdapterSummary[] = [];

  for (const adapter of adapters) {
    const summary: AdapterSummary = { adapter: adapter.id, status: "ok", fetched: 0, staged: 0, unchanged: 0 };
    const missing = adapter.requiredEnv.filter((name) => !env[name]);
    const { data: run } = await admin
      .from("ingestion_runs")
      .insert({ adapter_id: adapter.id })
      .select("id")
      .single();

    if (missing.length > 0) {
      summary.status = "skipped";
      summary.message = `설정되지 않은 값: ${missing.join(", ")}`;
    } else {
      try {
        const checkedAt = new Date().toISOString();
        const result = await adapter.run({ year, env, fetchOfficial });
        summary.fetched = result.records.length;
        const notes = [...result.warnings];
        for (const record of result.records) {
          if (!isValidRecord(record)) {
            notes.push(`${record.certId} ${record.roundLabel}: 형식이 맞지 않아 건너뜁니다`);
            continue;
          }
          const { data, error } = await admin.rpc("stage_schedule_revision", {
            _cert_id: record.certId,
            _year: record.year,
            _round_key: record.roundKey,
            _round_label: record.roundLabel,
            _reg_start: record.regStart,
            _reg_end: record.regEnd,
            _exam_start: record.examStart,
            _exam_end: record.examEnd,
            _result_date: record.resultDate,
            _source_url: record.sourceUrl,
            _adapter_id: adapter.id,
            _checked_at: checkedAt,
          });
          if (error) throw new Error(`staging failed: ${error.message}`);
          if (data === "staged") summary.staged += 1;
          else summary.unchanged += 1;
        }
        if (notes.length > 0) summary.message = notes.slice(0, 8).join(" / ").slice(0, 500);
      } catch (error) {
        summary.status = "error";
        summary.message = safeMessage(error, env);
        console.error(`[ingest] ${adapter.id} failed: ${summary.message}`);
      }
    }

    const runId = (run as { id?: string } | null)?.id;
    if (runId) {
      await admin
        .from("ingestion_runs")
        .update({
          finished_at: new Date().toISOString(),
          status: summary.status,
          fetched_count: summary.fetched,
          staged_count: summary.staged,
          unchanged_count: summary.unchanged,
          message: summary.message ?? null,
        })
        .eq("id", runId);
    }
    summaries.push(summary);
  }
  return summaries;
}
