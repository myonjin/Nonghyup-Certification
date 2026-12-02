// One reading of an official schedule, before review. Dates are Asia/Seoul "YYYY-MM-DD".
export type StagedSchedule = {
  certId: string;
  year: number;
  roundKey: string;
  roundLabel: string;
  regStart: string | null;
  regEnd: string | null;
  examStart: string | null;
  examEnd: string | null;
  resultDate: string | null;
  sourceUrl: string; // the public page a person can open to check the dates
};

export type AdapterResult = { records: StagedSchedule[]; warnings: string[] };

export type AdapterContext = {
  // KST year the job runs in.
  year: number;
  env: Record<string, string | undefined>;
  // Fetches one of the adapter's own fixed URLs; rejects any host outside the allowlist.
  fetchOfficial: (url: string) => Promise<string>;
};

export type ScheduleAdapter = {
  id: string;
  label: string;
  kind: "api" | "scrape";
  // Environment variables the adapter needs; when one is missing the run is skipped.
  requiredEnv: string[];
  run: (ctx: AdapterContext) => Promise<AdapterResult>;
};

// The only hosts the ingestion job may contact. Adapters hold their URLs as constants:
// nothing from a request, the database or a fetched page ever becomes a fetch target.
export const OFFICIAL_HOSTS: ReadonlySet<string> = new Set(["apis.data.go.kr", "www.dataq.or.kr"]);

export function assertOfficialUrl(url: string): URL {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || !OFFICIAL_HOSTS.has(parsed.hostname) || parsed.username || parsed.port) {
    throw new Error(`Blocked fetch to a host outside the official source list: ${parsed.hostname}`);
  }
  return parsed;
}
