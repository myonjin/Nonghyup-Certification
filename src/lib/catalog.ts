// The public certification catalog. It ships in the app bundle so the level table works
// without any backend; supabase/migrations/*_seed_certifications.sql is generated from it
// (bun scripts/gen-cert-seed.ts) and a test keeps the two in sync.

export const TIERS = [3, 2, 1.5, 1, 0.5] as const;
export type Tier = (typeof TIERS)[number];

export const CATEGORIES = [
  "학위",
  "전문자격",
  "국가기술",
  "회계",
  "여신·심사",
  "외환·무역",
  "투자·자산관리",
  "리스크·준법",
  "IT·데이터",
  "어학",
  "사내제안",
] as const;
export type Category = (typeof CATEGORIES)[number];

// A grade family: the same qualification at different grades or score bands.
// Only the highest-scoring member a person holds counts toward their points.
export const FAMILIES = {
  degree: "학위",
  ntq: "국가기술자격 · 기타 동일 중직무분야",
  it211: "211 정보기술",
  safety251: "251 안전관리",
  accounting: "회계",
  credit: "여신1",
  pb: "PB",
  risk: "FRM",
  analyst: "투자분석",
  fx: "외환·국제금융",
  proposal: "제안 등급",
  computer: "컴퓨터활용능력",
  tcb: "기술신용평가사",
  linux: "리눅스마스터",
  "data-analytics": "데이터분석(ADP·ADsP)",
  sql: "SQL(SQLP·SQLD)",
  "data-architecture": "데이터아키텍처(DAP·DAsP)",
  toeic: "TOEIC",
  jpt: "JPT",
  hsk: "신HSK",
} as const;
export type FamilyId = keyof typeof FAMILIES;

export type Cert = {
  id: string;
  name: string;
  points: Tier;
  category: Category;
  family?: FamilyId;
  keywords?: string;
};

type Row = [
  id: string,
  name: string,
  category: Category,
  family?: FamilyId | undefined,
  keywords?: string,
];

function tier(points: Tier, rows: Row[]): Cert[] {
  return rows.map(([id, name, category, family, keywords]) => ({
    id,
    name,
    points,
    category,
    ...(family ? { family } : {}),
    ...(keywords ? { keywords } : {}),
  }));
}

export const CATALOG: Cert[] = [
  ...tier(3, [
    ["phd", "박사", "학위", "degree", "박사학위"],
    ["professional-engineer", "기술사(국가기술자격)", "국가기술", "ntq"],
    ["architect", "건축사", "전문자격"],
    ["lawyer", "변호사", "전문자격"],
    ["kicpa", "공인회계사", "전문자격", "accounting", "CPA KICPA"],
  ]),
  ...tier(2, [
    ["tax-accountant", "세무사", "전문자격"],
    ["appraiser", "감정평가사", "전문자격"],
    ["labor-attorney", "공인노무사", "전문자격"],
    ["judicial-scrivener", "법무사", "전문자격"],
    ["cfa", "CFA(국제재무분석사)", "투자·자산관리"],
  ]),
  ...tier(1.5, [
    ["masters", "석사", "학위", "degree", "석사학위"],
    ["aicpa", "AICPA(미국회계사)", "회계", "accounting", "USCPA"],
    ["cma", "CMA(국제공인관리회계사)", "회계", "accounting"],
    ["loan-officer-nh", "대출심사역(농협)", "여신·심사", "credit"],
    ["loan-officer-kbi", "여신심사역(금융연수원)", "여신·심사", "credit", "대출심사역"],
    ["credit-analyst-kbi", "신용분석사(금융연수원)", "여신·심사", "credit"],
    ["cfp", "CFP(국제공인자산관리사)", "투자·자산관리", "pb"],
    ["frm-garp", "FRM(국제재무위험관리사, GARP)", "리스크·준법", "risk"],
  ]),
  ...tier(1, [
    ["engineer", "기사(기타 중직무분야)", "국가기술", "ntq", "국가기술자격"],
    ["information-engineer", "정보처리기사", "국가기술", "it211"],
    ["bigdata-engineer", "빅데이터분석기사", "국가기술", "it211"],
    ["ergonomics-engineer", "인간공학기사", "국가기술", "safety251"],
    ["financial-manager", "재경관리사", "회계", "accounting"],
    ["proposal-master", "제안마스터", "사내제안", "proposal"],
    ["computer-1", "컴퓨터활용능력(1급)", "IT·데이터", "computer", "컴활"],
    ["cra", "CRA(신용위험분석사)", "여신·심사"],
    ["nh-sme-credit", "농협중소기업심사역", "여신·심사"],
    ["tcb-1", "기술신용평가사(1급)", "여신·심사", "tcb"],
    ["fx-nh", "외환전문역(농협)", "외환·무역", "fx"],
    ["intl-finance-kbi", "국제금융역(금융연수원)", "외환·무역", "fx"],
    ["trade-1", "국제무역사(1급)", "외환·무역"],
    ["cdcs", "CDCS(국제신용장전문가)", "외환·무역"],
    ["cpb", "프라이빗뱅커(CPB)", "투자·자산관리", "pb", "PB"],
    ["frm-kofia", "FRM(금융투자협회)", "리스크·준법", "risk", "재무위험관리사"],
    ["derivatives-adviser", "파생상품투자권유자문인력", "투자·자산관리"],
    ["fund-adviser", "펀드투자권유자문인력", "투자·자산관리"],
    ["securities-adviser", "증권투자권유자문인력", "투자·자산관리"],
    ["variable-insurance", "변액보험판매관리사", "투자·자산관리"],
    ["acams", "CAMS(국제자금세탁방지전문가)", "리스크·준법", undefined, "ACAMS AML"],
    ["linux-1", "리눅스마스터(1급)", "IT·데이터", "linux"],
    ["adp", "ADP", "IT·데이터", "data-analytics", "데이터분석 전문가"],
    ["sqlp", "SQLP", "IT·데이터", "sql", "SQL 전문가"],
    ["dap", "DAP", "IT·데이터", "data-architecture", "데이터아키텍처 전문가"],
    ["toeic-800", "TOEIC 800점 이상", "어학", "toeic", "토익"],
    ["jpt-650", "JPT 650점 이상", "어학", "jpt", "일본어"],
    ["hsk-5", "신HSK 5급 210점 이상", "어학", "hsk", "중국어"],
  ]),
  ...tier(0.5, [
    ["industrial-engineer", "산업기사(국가기술자격)", "국가기술", "ntq"],
    ["accounting-1", "회계관리(1급)", "회계", "accounting"],
    ["realtor", "공인중개사", "전문자격"],
    ["proposal-leader", "제안리더", "사내제안", "proposal"],
    ["computer-2", "컴퓨터활용능력(2급)", "IT·데이터", "computer", "컴활"],
    ["nh-personal-credit", "농협개인여신전문역", "여신·심사"],
    ["tcb-2", "기술신용평가사(2급)", "여신·심사", "tcb"],
    ["fx-kbi-1", "외환전문역(금융연수원) 1종", "외환·무역", "fx"],
    ["fx-kbi-2", "외환전문역(금융연수원) 2종", "외환·무역", "fx"],
    ["afpk", "AFPK", "투자·자산관리", "pb", "재무설계사"],
    ["fp", "FP(자산관리사)", "투자·자산관리", "pb"],
    ["arps", "은퇴설계전문가(ARPS)", "투자·자산관리"],
    ["credit-manager", "신용관리사", "여신·심사"],
    ["investment-analyst-kr", "한국투자애널리스트", "투자·자산관리", "analyst"],
    ["research-analyst", "금융투자분석사", "투자·자산관리", "analyst"],
    ["asset-manager", "투자자산운용사", "투자·자산관리"],
    ["linux-2", "리눅스마스터(2급)", "IT·데이터", "linux"],
    ["adsp", "ADsP", "IT·데이터", "data-analytics", "데이터분석 준전문가"],
    ["sqld", "SQLD", "IT·데이터", "sql", "SQL 개발자"],
    ["dasp", "DAsP", "IT·데이터", "data-architecture", "데이터아키텍처 준전문가"],
    ["toeic-600", "TOEIC 600점 이상~800점 미만", "어학", "toeic", "토익"],
    ["jpt-550", "JPT 550점 이상~650점 미만", "어학", "jpt", "일본어"],
    ["hsk-4", "신HSK 4급 195점 이상~5급 210점 미만", "어학", "hsk", "중국어"],
  ]),
];

const BY_ID = new Map(CATALOG.map((c) => [c.id, c]));

export function getCert(id: string): Cert | undefined {
  return BY_ID.get(id);
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, "");
}

export function searchCatalog(filters: { q?: string; tier?: number; category?: string }): Cert[] {
  const q = normalize(filters.q ?? "");
  return CATALOG.filter((c) => {
    if (filters.tier && c.points !== filters.tier) return false;
    if (filters.category && c.category !== filters.category) return false;
    if (!q) return true;
    return normalize(`${c.name} ${c.keywords ?? ""} ${c.category}`).includes(q);
  });
}
