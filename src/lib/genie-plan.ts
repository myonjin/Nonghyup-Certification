import { MAX_POINTS, computeGain, computeStanding } from "./level";

/*
 * 지니's plan: 이 앱을 만든 사람이 추천하는 10점 코스. 시험 범위를 비교해 줄 세운 recommendations.ts와는 별개다.
 * 순서나 캠프를 바꿀 때는 GENIE_PLAN만 고친다. 14개를 모두 따면 딱 10점이다 (genie-plan.test.ts가 지킨다).
 */
export type PlanCert = { id: string; label: string; note?: string };
type PlanCamp = { reason: string; certs: readonly PlanCert[] };

export const GENIE_PLAN: readonly PlanCamp[] = [
  {
    reason: "기초를 다지는 첫 캠프예요",
    certs: [
      { id: "information-engineer", label: "정보처리기사" },
      { id: "sqld", label: "SQLD" },
      { id: "adsp", label: "ADsP" },
      { id: "arps", label: "은퇴설계전문가" },
      { id: "computer-2", label: "컴활 2급" },
      { id: "linux-2", label: "리눅스마스터 2급" },
    ],
  },
  {
    reason: "0.5점씩 차근차근 더해요",
    certs: [
      { id: "dasp", label: "DAsP" },
      { id: "credit-manager", label: "신용관리사" },
    ],
  },
  {
    reason: "금융 4종, 교육과 등록이 먼저예요",
    certs: [
      { id: "variable-insurance", label: "변액보험판매" },
      { id: "fund-adviser", label: "펀드투자권유" },
      { id: "securities-adviser", label: "증권투자권유" },
      { id: "derivatives-adviser", label: "파생상품투자권유" },
    ],
  },
  {
    reason: "여기만 넘으면 10점이에요",
    certs: [
      { id: "ergonomics-engineer", label: "인간공학기사" },
      { id: "toeic-600", label: "토익 600점", note: "3년만 인정돼요" },
    ],
  },
];

const PLAN_CERTS = GENIE_PLAN.flatMap((camp) => camp.certs);
const planIndex = (id: string) => {
  const index = PLAN_CERTS.findIndex((cert) => cert.id === id);
  return index < 0 ? PLAN_CERTS.length : index;
};

/** 오를 캠프 하나. pointsAfter는 여기까지 다 땄을 때의 내 점수 */
export type Camp = {
  name: string;
  reason: string;
  certs: readonly PlanCert[];
  pointsAfter: number;
};
export type GenieRoute = {
  /** 지금 내 점수 (코스에 없는 자격도 들어간다) */
  points: number;
  /** 아래에서 위로 오르는 순서. 10점을 채웠으면 비어 있다 */
  camps: Camp[];
  /** 점수에 들어간 내 자격. 코스 순서대로, 코스에 없는 것은 뒤에 */
  done: { id: string; label: string; points: number }[];
};

/**
 * 딴 자격은 등산완료로 빼고 남은 것끼리 등산로를 만든다.
 * 다 딴 캠프는 없애고 1캠프부터 번호를 다시 매기며, 10점이 되는 캠프가 정상이다.
 */
export function genieRoute(ownedIds: readonly string[]): GenieRoute {
  const { points, counted } = computeStanding(ownedIds);
  const climbed = [...ownedIds];
  const left: Omit<Camp, "name">[] = [];

  for (const { reason, certs } of GENIE_PLAN) {
    if ((left.at(-1)?.pointsAfter ?? points) >= MAX_POINTS) break;
    // 같은 계열의 자격이 이미 있어 점수가 오르지 않는 것도 딸 필요가 없다
    const todo = certs.filter(({ id }) => computeGain(ownedIds, id).points > 0);
    if (!todo.length) continue;
    climbed.push(...todo.map(({ id }) => id));
    left.push({ reason, certs: todo, pointsAfter: computeStanding(climbed).points });
  }

  return {
    points,
    camps: left.map((camp, i) => ({
      ...camp,
      name: i === left.length - 1 ? "정상" : `${i + 1}캠프`,
    })),
    done: [...counted]
      .sort((a, b) => planIndex(a.id) - planIndex(b.id))
      .map((cert) => ({
        id: cert.id,
        label: PLAN_CERTS[planIndex(cert.id)]?.label ?? cert.name,
        points: cert.points,
      })),
  };
}
