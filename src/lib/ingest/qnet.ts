import { z } from "zod";
import { isRealDate, toIso } from "../kst";
import type { AdapterResult, ScheduleAdapter, StagedSchedule } from "./types";

// 한국산업인력공단 "국가자격 시험일정 조회 서비스" (공공데이터포털 15074408).
const QNET_ENDPOINT = "https://apis.data.go.kr/B490007/qualExamSchd/getQualExamSchdList";
// The page a person can open to check the dates; the API URL itself carries the service key.
const QNET_PUBLIC_URL = "https://www.q-net.or.kr/crf021.do?id=crf02101&scheType=01";
const PAGE_SIZE = 200;
const MAX_PAGES = 10;

const itemSchema = z.looseObject({
  implYy: z.coerce.string().optional(),
  description: z.string().optional(),
  docRegStartDt: z.coerce.string().optional(),
  docRegEndDt: z.coerce.string().optional(),
  docExamStartDt: z.coerce.string().optional(),
  docExamEndDt: z.coerce.string().optional(),
  docPassDt: z.coerce.string().optional(),
  pracRegStartDt: z.coerce.string().optional(),
  pracRegEndDt: z.coerce.string().optional(),
  pracExamStartDt: z.coerce.string().optional(),
  pracExamEndDt: z.coerce.string().optional(),
  pracPassDt: z.coerce.string().optional(),
});
export type QnetItem = z.infer<typeof itemSchema>;

const bodySchema = z.looseObject({
  items: z.union([z.array(itemSchema), z.looseObject({ item: z.union([z.array(itemSchema), itemSchema]) }), z.literal("")]).optional(),
  totalCount: z.coerce.number().optional(),
});
const envelopeSchema = z.looseObject({
  header: z.looseObject({ resultCode: z.coerce.string(), resultMsg: z.string().optional() }),
  body: bodySchema.optional(),
});

export function parseQnetPage(json: unknown): { items: QnetItem[]; totalCount: number } {
  const root = json && typeof json === "object" && "response" in json ? (json as { response: unknown }).response : json;
  const parsed = envelopeSchema.safeParse(root);
  if (!parsed.success) throw new Error("qnet: unexpected response shape");
  const { header, body } = parsed.data;
  if (header.resultCode !== "00") throw new Error(`qnet: API error ${header.resultCode} ${header.resultMsg ?? ""}`.trim());
  const raw = body?.items;
  let items: QnetItem[] = [];
  if (Array.isArray(raw)) items = raw;
  else if (raw && typeof raw === "object") items = Array.isArray(raw.item) ? raw.item : [raw.item];
  return { items, totalCount: body?.totalCount ?? items.length };
}

// "20260103" -> "2026-01-03"; anything else is treated as not announced.
function ymd(value: string | undefined): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})$/.exec((value ?? "").trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  return isRealDate(year, month, day) ? toIso({ year, month, day }) : null;
}

// Which catalog entries a 국가기술자격 plan covers, read from its description.
export function gradesInDescription(description: string): string[] {
  const out: string[] = [];
  if (description.includes("기술사")) out.push("professional-engineer");
  if (description.includes("산업기사")) out.push("industrial-engineer");
  if (description.replace(/산업기사/g, "").includes("기사")) out.push("engineer");
  return out;
}

type Phase = { suffix: string; label: string; reg: [string | null, string | null]; exam: [string | null, string | null]; result: string | null };

function phasesOf(item: QnetItem, certId: string): Phase[] {
  const second = certId === "professional-engineer" ? "면접" : "실기";
  return [
    { suffix: "필기", label: "필기", reg: [ymd(item.docRegStartDt), ymd(item.docRegEndDt)], exam: [ymd(item.docExamStartDt), ymd(item.docExamEndDt)], result: ymd(item.docPassDt) },
    { suffix: second, label: second, reg: [ymd(item.pracRegStartDt), ymd(item.pracRegEndDt)], exam: [ymd(item.pracExamStartDt), ymd(item.pracExamEndDt)], result: ymd(item.pracPassDt) },
  ];
}

export function mapQnetItems(items: QnetItem[], year: number): AdapterResult {
  const warnings: string[] = [];
  const byKey = new Map<string, StagedSchedule | "conflict">();
  for (const item of items) {
    const description = (item.description ?? "").trim();
    const roundNo = /제\s*(\d+)\s*회/.exec(description)?.[1];
    const certIds = gradesInDescription(description);
    if (!roundNo || certIds.length === 0) continue;
    for (const certId of certIds) {
      for (const phase of phasesOf(item, certId)) {
        const [examStart, examEnd] = phase.exam;
        if (!examStart) continue; // this phase has no announced exam date
        const [regStart, regEnd] = phase.reg;
        const record: StagedSchedule = {
          certId,
          year,
          roundKey: `${roundNo}-${phase.suffix}`,
          roundLabel: `제${roundNo}회 ${phase.label}`,
          regStart,
          regEnd: regStart && regEnd && regEnd > regStart ? regEnd : null,
          examStart,
          examEnd: examEnd && examEnd > examStart ? examEnd : null,
          resultDate: phase.result,
          sourceUrl: QNET_PUBLIC_URL,
        };
        const key = `${certId}|${record.roundKey}`;
        const seen = byKey.get(key);
        if (!seen) byKey.set(key, record);
        else if (seen !== "conflict" && JSON.stringify(seen) !== JSON.stringify(record)) {
          // Two plans disagree for the same grade and round: stage neither instead of guessing.
          byKey.set(key, "conflict");
          warnings.push(`${record.roundLabel} (${certId}): 종목별 일정이 서로 달라 건너뜁니다`);
        }
      }
    }
  }
  const records = [...byKey.values()].filter((r): r is StagedSchedule => r !== "conflict");
  return { records, warnings };
}

export const qnetAdapter: ScheduleAdapter = {
  id: "qnet-national-technical",
  label: "국가기술자격 시험일정 API (한국산업인력공단)",
  kind: "api",
  requiredEnv: ["DATA_GO_KR_SERVICE_KEY"],
  run: async ({ year, env, fetchOfficial }) => {
    const serviceKey = env["DATA_GO_KR_SERVICE_KEY"] ?? "";
    const all: AdapterResult = { records: [], warnings: [] };
    for (const implYy of [year, year + 1]) {
      const items: QnetItem[] = [];
      for (let pageNo = 1; pageNo <= MAX_PAGES; pageNo++) {
        const url = new URL(QNET_ENDPOINT);
        url.search = new URLSearchParams({
          serviceKey,
          numOfRows: String(PAGE_SIZE),
          pageNo: String(pageNo),
          dataFormat: "json",
          implYy: String(implYy),
          qualgbCd: "T",
        }).toString();
        const page = parseQnetPage(JSON.parse(await fetchOfficial(url.toString())));
        items.push(...page.items);
        if (page.items.length === 0 || items.length >= page.totalCount) break;
      }
      const mapped = mapQnetItems(items, implYy);
      all.records.push(...mapped.records);
      all.warnings.push(...mapped.warnings);
    }
    return all;
  },
};
