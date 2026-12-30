import { isRealDate, toIso } from "../kst";
import type { AdapterResult, ScheduleAdapter, StagedSchedule } from "./types";

// 한국데이터산업진흥원 데이터자격검정 연간 일정표 (ADP, ADsP, SQLP, SQLD, DAP, DAsP).
export const DATAQ_SCHEDULE_URL = "https://www.dataq.or.kr/www/accept/schedule.do";

const NAME_TO_CERT: Record<string, string> = {
  빅데이터분석기사: "bigdata-engineer",
  데이터분석전문가: "adp",
  데이터분석준전문가: "adsp",
  SQL전문가: "sqlp",
  SQL개발자: "sqld",
  데이터아키텍처전문가: "dap",
  데이터아키텍처준전문가: "dasp",
};

function cellText(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

type Range = { start: string; end: string | null };

// "3.3~9", "4.24~5.6", "4.4(토)", "3.20". Anything else is rejected rather than guessed.
export function parseDataqDates(text: string, year: number): Range | null {
  const cleaned = text.replace(/\([^)]*\)/g, "").replace(/\s+/g, "");
  const m = /^(\d{1,2})\.(\d{1,2})(?:[~∼-](?:(\d{1,2})\.)?(\d{1,2}))?$/.exec(cleaned);
  if (!m) return null;
  const startMonth = Number(m[1]);
  const startDay = Number(m[2]);
  if (!isRealDate(year, startMonth, startDay)) return null;
  const start = toIso({ year, month: startMonth, day: startDay });
  if (m[4] === undefined) return { start, end: null };
  const endMonth = m[3] === undefined ? startMonth : Number(m[3]);
  const endDay = Number(m[4]);
  // A range that wraps past December ends in the next year.
  const endYear = endMonth < startMonth ? year + 1 : year;
  if (!isRealDate(endYear, endMonth, endDay)) return null;
  const end = toIso({ year: endYear, month: endMonth, day: endDay });
  if (end < start) return null;
  return { start, end: end === start ? null : end };
}

export function parseDataqSchedule(html: string): AdapterResult {
  const warnings: string[] = [];
  const tableStart = html.indexOf("table_schdule_all");
  if (tableStart < 0) throw new Error("dataq: schedule table not found");
  const tableEnd = html.indexOf("</table>", tableStart);
  const table = html.slice(tableStart, tableEnd < 0 ? undefined : tableEnd);

  const yearMatch = /<caption>\s*(\d{4})년/.exec(table);
  if (!yearMatch) throw new Error("dataq: schedule year not found");
  const year = Number(yearMatch[1]);

  const header = /<thead>([\s\S]*?)<\/thead>/.exec(table)?.[1] ?? "";
  const headers = [...header.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map((h) =>
    cellText(h[1] ?? "").replace(/\s+/g, ""),
  );
  const expected = ["구분", "회차", "원서접수", "수험표발급", "시험일"];
  if (expected.some((label, i) => headers[i] !== label) || !(headers[6] ?? "").startsWith("합격")) {
    throw new Error("dataq: schedule table layout changed");
  }

  const body = table.slice(table.indexOf("<tbody"));
  const records: StagedSchedule[] = [];
  let name = "";
  let round = "";
  // Rows are split on "<tr" because the page nests an unclosed row.
  for (const chunk of body.split(/<tr\b/).slice(1)) {
    const cells = [...chunk.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((c) =>
      cellText(c[1] ?? ""),
    );
    if (cells.length === 1) {
      name = cells[0] ?? "";
      continue;
    }
    if (cells.length < 7) continue;
    // The last 7 cells are always: phase, registration, ticket, exam, review, result, documents.
    if (cells.length >= 9) name = cells[cells.length - 9] ?? name;
    if (cells.length >= 8) round = cells[cells.length - 8] ?? round;
    const [phase = "", reg = "", , exam = "", , result = ""] = cells.slice(-7);

    const certId = NAME_TO_CERT[name.replace(/\s+/g, "")];
    if (!certId) continue; // a qualification outside the catalog
    const roundNo = /^제\s*(\d+)\s*회$/.exec(round)?.[1];
    if (!roundNo) {
      warnings.push(`${name}: 회차를 읽지 못했습니다 (${round})`);
      continue;
    }
    const phaseLabel = phase === "필기" || phase === "실기" ? phase : "";
    const regRange = parseDataqDates(reg, year);
    const examRange = parseDataqDates(exam, year);
    const resultRange = parseDataqDates(result, year);
    if (!regRange || !examRange || !resultRange) {
      warnings.push(`${name} ${round} ${phaseLabel}: 날짜를 읽지 못해 건너뜁니다`);
      continue;
    }
    records.push({
      certId,
      year,
      roundKey: phaseLabel ? `${roundNo}-${phaseLabel}` : roundNo,
      roundLabel: phaseLabel ? `${round} ${phaseLabel}` : round,
      regStart: regRange.start,
      regEnd: regRange.end,
      examStart: examRange.start,
      examEnd: examRange.end,
      resultDate: resultRange.start,
      sourceUrl: DATAQ_SCHEDULE_URL,
    });
  }
  if (records.length === 0) throw new Error("dataq: no schedule rows parsed");
  return { records, warnings };
}

export const dataqAdapter: ScheduleAdapter = {
  id: "dataq-annual",
  label: "데이터자격검정 연간 일정 (dataq.or.kr)",
  kind: "scrape",
  requiredEnv: [],
  run: async ({ fetchOfficial }) => parseDataqSchedule(await fetchOfficial(DATAQ_SCHEDULE_URL)),
};
