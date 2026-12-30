import { CATALOG, type Cert } from "./catalog";
import { computeGain, type Gain } from "./level";

// Editorial estimates, not an official difficulty ranking or measured study times.
// See docs/recommendations.md for scope, evidence and update rules.
export const RECOMMENDATION_REVIEWED_ON = "2026-12-03";
export const DIFFICULTY_LABELS = {
  1: "입문",
  2: "기초 학습",
  3: "차근차근 준비",
  4: "심화 학습",
  5: "장기 도전",
} as const;

export type RecommendationProfile = {
  certId: string;
  difficulty: keyof typeof DIFFICULTY_LABELS;
  reason: string;
  source: { label: string; url: string };
  condition?: string;
};

const source = (label: string, url: string) => ({ label, url });
const kbi = (id: string) =>
  source(
    "한국금융연수원 자격 안내",
    `https://www.kbi.or.kr/platformWeb/Qual.do?cmd=openPage&p_iQlfn=${id}&pageName=qualInfo`,
  );
const computer = source(
  "대한상공회의소 시험 안내",
  "https://license.korcham.net/co/examguide.do?cd=0103&mm=202",
);
const linux = source("KAIT 시험 안내", "https://manager.ihd.or.kr/introducesubject1.do");
const accounting = source(
  "삼일회계법인 시험 안내",
  "https://www.samilexam.com/exam-info/regulation",
);
const kofia = source("금융투자협회 시험 안내", "https://license.kofia.or.kr/examInfo/examInfo.do");
const tcb = source("기술보증기금 응시 안내", "https://tca.kibo.or.kr/any/main/applyInfo.do");
const analytics = source(
  "서울사이버대 자격 안내 · 보조자료",
  "https://xai.iscu.ac.kr/html/curriculum/certificate.asp?tab=cont2",
);
const sql = source("데이터자격검정 SQL 안내", "https://www.dataq.or.kr/www/sub/a_04.do");
const architecture = source(
  "민간자격정보서비스 자격 안내",
  "https://www.pqi.or.kr/inf/qul/infQulBasDetail.do?searchQulId=478",
);

function profile(
  certId: string,
  difficulty: RecommendationProfile["difficulty"],
  reason: string,
  reference: RecommendationProfile["source"],
  condition?: string,
): RecommendationProfile {
  return { certId, difficulty, reason, source: reference, ...(condition ? { condition } : {}) };
}

// Order within each band is a provisional editorial preference for a financial
// office worker new to certification study; no fabricated pass-rate statistics.
export const RECOMMENDATION_PROFILES: readonly RecommendationProfile[] = [
  profile(
    "computer-2",
    1,
    "엑셀 중심으로 범위가 비교적 좁아요. 필기와 실기 연습을 함께 준비해요.",
    computer,
  ),
  profile(
    "fund-adviser",
    1,
    "펀드 상품과 투자권유 업무가 익숙하다면 먼저 검토할 만해요.",
    kofia,
    "투자자 보호 교육의 수강 대상인지 확인하고 해당 교육을 수료해야 해요.",
  ),
  profile(
    "adsp",
    2,
    "실기 없이 데이터 이해·분석 기초를 공부해요. 통계 용어는 따로 익혀야 해요.",
    analytics,
  ),
  profile(
    "fx-kbi-1",
    2,
    "개인 외환 업무와 연결하기 좋아요. 외환 법규와 환리스크를 준비해요.",
    kbi("09"),
  ),
  profile(
    "sqld",
    2,
    "데이터 모델과 SQL 기초부터 시작해요. 쿼리를 직접 연습하면 이해에 도움이 돼요.",
    sql,
  ),
  profile(
    "arps",
    2,
    "은퇴설계에 범위를 집중할 수 있어요. 사전교육 시간도 함께 고려해요.",
    source("한국FP협회 ARPS 과정", "https://cyber.fpkorea.com/mobile/arps.jsp"),
    "지정 과정 수료 후 시험에 합격해야 해요. 교육 비용과 수료 마감을 확인해요.",
  ),
  profile(
    "securities-adviser",
    2,
    "증권상품과 관련 법규를 준비해요. 상품 설명 업무 경험을 활용할 수 있어요.",
    kofia,
    "투자자 보호 교육의 수강 대상인지 확인하고 해당 교육을 수료해야 해요.",
  ),
  profile(
    "accounting-1",
    2,
    "재무회계·세무회계를 공부해요. 회계가 처음이면 분개 기초부터 시작해요.",
    accounting,
  ),
  profile(
    "linux-2",
    2,
    "1·2차 시험을 준비해요. 실기형 시험은 없지만 명령어와 운영체제 학습이 필요해요.",
    linux,
  ),
  profile(
    "credit-manager",
    3,
    "여신·채권 업무 경험을 활용할 수 있어요. 법률과 채권관리 용어를 함께 익혀요.",
    source(
      "민간자격정보서비스 신용관리사 안내",
      "https://www.pqi.or.kr/inf/qul/infQulBasDetail.do?qulId=584",
    ),
  ),
  profile(
    "fx-kbi-2",
    3,
    "수출입·무역금융 지식이 필요해요. 1종과는 별개의 자격이라 각각 점수가 쌓여요.",
    kbi("10"),
  ),
  profile(
    "dasp",
    3,
    "데이터 구조와 모델링 중심이에요. IT 설계 용어가 낯설면 기초 학습을 먼저 해요.",
    architecture,
  ),
  profile(
    "derivatives-adviser",
    3,
    "파생상품의 구조와 위험을 이해해야 해요. 기초 금융상품을 공부한 뒤 도전해요.",
    kofia,
    "투자자 보호 교육의 수강 대상인지 확인하고 해당 교육을 수료해야 해요.",
  ),
  profile(
    "asset-manager",
    3,
    "금융상품·법규·투자운용을 폭넓게 공부해요. 암기와 계산 연습을 함께 해요.",
    kofia,
  ),
  profile(
    "fp",
    3,
    "세무·보험·금융자산·부동산 등 학습 범위가 넓어요. 자산관리 업무와 연결하기 좋아요.",
    kbi("04"),
  ),
  profile(
    "afpk",
    3,
    "재무설계 전반을 공부해요. 시험 공부와 교육 이수 계획을 함께 잡아요.",
    source("한국재무설계협회 AFPK 안내", "https://www.ifpk.org/?mnu_usn=38"),
    "지정 교육 이수 또는 교육 면제 요건과 자격인증 절차를 확인해요.",
  ),
  profile(
    "financial-manager",
    3,
    "회계관리 1급의 기초를 활용하기 좋아요. 원가관리회계까지 학습 범위가 넓어져요.",
    accounting,
  ),
  profile(
    "trade-1",
    3,
    "무역규범·결제·계약·무역영어를 준비해요. 외환 실무 경험이 있으면 연결하기 좋아요.",
    source("한국무역협회 시험 안내", "https://newtradecampus.kita.net/page/user_certificate_exam1"),
  ),
  profile(
    "tcb-2",
    3,
    "기술평가와 신용평가를 함께 공부해요. 재무·여신 기초를 익힌 뒤 검토해요.",
    tcb,
    "급수별 응시자격과 선행 자격 요건을 기술보증기금에서 확인해야 해요.",
  ),
  profile(
    "computer-1",
    4,
    "엑셀에 데이터베이스 실기가 더해져요. 2급 보유자는 실제 추가 인정이 0.5점이에요.",
    computer,
  ),
  profile(
    "intl-finance-kbi",
    4,
    "국제금융·외환·금융영어 등 폭넓은 준비가 필요해요. 외환 기초 뒤에 검토해요.",
    kbi("03"),
  ),
  profile(
    "research-analyst",
    4,
    "증권 분석·가치평가 관련 계산과 이론을 준비해요. 회계와 투자 기초가 도움이 돼요.",
    kofia,
  ),
  profile(
    "frm-kofia",
    4,
    "파생상품과 위험관리 이론·계산을 깊게 공부해요. 금융 기초를 쌓은 뒤 도전해요.",
    kofia,
  ),
  profile(
    "linux-1",
    4,
    "서버·네트워크 관리와 작업형 실기를 준비해요. 2급보다 실무 연습 부담이 커요.",
    linux,
  ),
  profile(
    "cdcs",
    4,
    "신용장 규칙과 서류 심사를 깊게 공부해요. 무역금융 경험과 영어 독해가 도움이 돼요.",
    source(
      "LIBF CDCS 과정 안내",
      "https://www.walbrook.ac.uk/libf/professional-qualifications/trade-and-transaction-banking/certificate-for-documentary-credit-specialists-cdcs/",
    ),
  ),
  profile(
    "cpb",
    4,
    "자산관리 기초 뒤에 전문 상담 역량을 확장해요. 필기 외 실무교육도 고려해요.",
    kbi("25"),
    "FP·AFPK·CFP 보유 또는 지정 연수 수료 등 응시요건과 2차 교육을 확인해요.",
  ),
  profile(
    "acams",
    4,
    "자금세탁방지 규정과 사례를 공부해요. 관련 업무 경험과 교육 비용을 함께 고려해요.",
    source("ACAMS CAMS 자격 안내", "https://www.acams.org/en/certifications/cams-certification"),
    "학력·경력·교육 등을 합산한 40학점 응시요건과 회원·인증 조건을 확인해요.",
  ),
  profile(
    "cra",
    5,
    "신용위험 측정과 심사를 깊게 공부해요. 단기 점수 확보보다 여신 전문성 확장에 맞아요.",
    kbi("05"),
    "1·2차 시험 외 실무교육과 3년 이상 실무경력 등 최종 취득 조건을 확인해요.",
  ),
  profile(
    "tcb-1",
    5,
    "기술평가 전문 역량을 쌓은 뒤 검토해요. 하위 급수보다 준비 부담을 크게 잡아요.",
    tcb,
    "급수·학력·기술평가 경력 등 본인에게 적용되는 응시요건을 확인해요.",
  ),
  profile(
    "sqlp",
    5,
    "SQL 심화·성능 최적화까지 준비해요. SQLD를 딴 직후보다 실무 연습 후에 검토해요.",
    source("데이터자격검정 SQL 안내", "https://www.dataq.or.kr/www/sub/a_04.do"),
    "학력·경력·자격별 최신 응시요건과 출제기준을 확인해요.",
  ),
  profile(
    "dap",
    5,
    "데이터 설계와 모델링을 깊게 공부해요. 설계 경험을 쌓은 뒤 검토해요.",
    architecture,
    "학력·경력·자격별 최신 응시요건과 출제기준을 확인해요.",
  ),
  profile(
    "adp",
    5,
    "통계·분석 이론과 분석 실기를 함께 준비해요. ADsP 이후에도 충분한 실습이 필요해요.",
    analytics,
    "ADsP 보유 또는 학력·경력 등 응시요건과 실기 응시 절차를 확인해요.",
  ),
];

const PROFILES_BY_ID = new Map(RECOMMENDATION_PROFILES.map((p) => [p.certId, p]));
export const RECOMMENDATION_SCOPE = CATALOG.filter(
  (cert) =>
    (cert.points === 0.5 || cert.points === 1) &&
    cert.category !== "어학" &&
    cert.category !== "전문자격" &&
    !(cert.category === "국가기술" && cert.points === 1),
);

const REVIEW_REASONS: Record<string, string> = {
  "industrial-engineer":
    "종목에 따라 실기·응시요건·준비량이 달라요. 산업기사 세부 종목을 정한 뒤 비교해야 해요.",
  "proposal-leader": "사내 제안 인정 기준과 선발·교육 절차 확인이 필요해요.",
  "proposal-master": "사내 제안 인정 기준과 선발·교육 절차 확인이 필요해요.",
  "nh-personal-credit": "농협 내부 교육·시험 공고를 확인해야 준비 부담을 비교할 수 있어요.",
  "nh-sme-credit": "농협 내부 교육·시험 공고를 확인해야 준비 부담을 비교할 수 있어요.",
  "fx-nh": "금융연수원 외환전문역과 다른 자격이에요. 농협 내부 공고 확인이 필요해요.",
  "variable-insurance":
    "목록의 판매관리사와 시행기관 판매자격시험의 인정 관계를 먼저 확인해야 해요.",
  "investment-analyst-kr": "현재 시행 여부와 정확한 발급기관·인정 요건을 먼저 확인해야 해요.",
};

export const UNRANKED_CERTIFICATIONS = RECOMMENDATION_SCOPE.filter(
  (c) => !PROFILES_BY_ID.has(c.id),
).map((cert) => ({
  cert,
  reason: REVIEW_REASONS[cert.id] ?? "최신 시험 안내 확인 후 추천 순서를 정할 예정이에요.",
}));

export type CertRecommendation = { cert: Cert; profile: RecommendationProfile; gain: Gain };
export type RecommendationOptions = {
  tier?: 0 | 0.5 | 1;
  includeConditional?: boolean;
  wishlistIds?: readonly string[];
};

export function recommendCertifications(
  ownedIds: readonly string[],
  options: RecommendationOptions = {},
): CertRecommendation[] {
  const wished = new Set(options.wishlistIds ?? []);
  const byId = new Map(RECOMMENDATION_SCOPE.map((cert) => [cert.id, cert]));
  return RECOMMENDATION_PROFILES.flatMap((profile) => {
    const cert = byId.get(profile.certId);
    if (!cert || wished.has(cert.id) || (options.tier && cert.points !== options.tier)) return [];
    if (profile.condition && !options.includeConditional) return [];
    const gain = computeGain(ownedIds, cert.id);
    if (gain.points <= 0) return [];
    return [{ cert, profile, gain }];
  });
}
