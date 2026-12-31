import { describe, expect, it } from "vitest";
import { CATALOG, getCert } from "@/lib/catalog";
import { GENIE_PLAN, genieRoute } from "@/lib/genie-plan";
import { computeStanding } from "@/lib/level";

const planIds = GENIE_PLAN.flatMap((camp) => camp.certs.map((cert) => cert.id));
const summary = (ownedIds: string[]) =>
  genieRoute(ownedIds).camps.map(
    (camp) => `${camp.name} ${camp.certs.map((cert) => cert.id).join(",")} ${camp.pointsAfter}`,
  );

describe("지니's plan 구성", () => {
  it("14개를 모두 따면 딱 10점이고, 같은 계열끼리 겹쳐 버려지는 점수가 없다", () => {
    expect(planIds).toHaveLength(14);
    expect(planIds.filter((id) => !getCert(id))).toEqual([]);
    expect(computeStanding(planIds)).toMatchObject({ rawPoints: 10, shadowed: [] });
  });

  it("아직 하나도 안 딴 사람은 정처기가 있는 1캠프부터 시작한다", () => {
    expect(summary([])).toEqual([
      "1캠프 information-engineer,sqld,adsp,arps,computer-2,linux-2 3.5",
      "2캠프 dasp,credit-manager 4.5",
      "3캠프 variable-insurance,fund-adviser,securities-adviser,derivatives-adviser 8.5",
      "정상 ergonomics-engineer,toeic-600 10",
    ]);
    expect(genieRoute([])).toMatchObject({ points: 0, done: [] });
  });
});

describe("딴 자격은 등산완료로 내리고 남은 것끼리 오른다", () => {
  it("정처기, SQLD, ADsP를 딴 사람은 2점에서 출발해 11개를 오른다", () => {
    const owned = ["sqld", "information-engineer", "adsp"];
    expect(summary(owned)).toEqual([
      "1캠프 arps,computer-2,linux-2 3.5",
      "2캠프 dasp,credit-manager 4.5",
      "3캠프 variable-insurance,fund-adviser,securities-adviser,derivatives-adviser 8.5",
      "정상 ergonomics-engineer,toeic-600 10",
    ]);
    const { points, done } = genieRoute(owned);
    expect(points).toBe(2);
    // 딴 순서가 아니라 코스 순서로 모은다
    expect(done.map(({ label, points }) => `${label} ${points}`)).toEqual([
      "정보처리기사 1",
      "SQLD 0.5",
      "ADsP 0.5",
    ]);
  });

  it("한 캠프를 다 따면 그 캠프가 사라지고 번호를 1부터 다시 매긴다", () => {
    const first = GENIE_PLAN[0]!.certs.map((cert) => cert.id);
    expect(summary(first)).toEqual([
      "1캠프 dasp,credit-manager 4.5",
      "2캠프 variable-insurance,fund-adviser,securities-adviser,derivatives-adviser 8.5",
      "정상 ergonomics-engineer,toeic-600 10",
    ]);
  });

  it("하나만 남으면 그 캠프가 정상이다", () => {
    expect(summary(planIds.filter((id) => id !== "toeic-600"))).toEqual(["정상 toeic-600 10"]);
  });

  it("같은 계열의 자격이 이미 있어 점수가 안 오르는 것은 빼고, 가진 자격을 대신 보여 준다", () => {
    const route = genieRoute(["computer-1", "bigdata-engineer"]);
    const left = route.camps.flatMap((camp) => camp.certs.map((cert) => cert.id));
    expect(left).not.toContain("computer-2");
    expect(left).not.toContain("information-engineer");
    expect(route.done.map(({ label }) => label).sort()).toEqual([
      "빅데이터분석기사",
      "컴퓨터활용능력(1급)",
    ]);
  });

  it("코스에 없는 자격도 지금 점수에 들어가고, 10점이 되는 캠프가 정상이 된다", () => {
    const route = genieRoute(["phd"]);
    expect(route.points).toBe(3);
    expect(route.done).toEqual([{ id: "phd", label: "박사", points: 3 }]);
    expect(route.camps.map((camp) => `${camp.name} ${camp.pointsAfter}`)).toEqual([
      "1캠프 6.5",
      "2캠프 7.5",
      "정상 10",
    ]);
  });

  it("10점을 채웠으면 더 오를 캠프가 없다", () => {
    expect(genieRoute(planIds)).toMatchObject({ points: 10, camps: [] });
    expect(genieRoute(["phd", "lawyer", "kicpa", "tax-accountant"]).camps).toEqual([]);
  });

  it("누구에게나 오를수록 점수가 커지고 마지막은 10점이다", () => {
    for (const { id } of CATALOG) {
      const { points, camps } = genieRoute([id]);
      const steps = [points, ...camps.map((camp) => camp.pointsAfter)];
      expect(
        [...new Set(steps)].sort((a, b) => a - b),
        id,
      ).toEqual(steps);
      expect(steps.at(-1), id).toBe(10);
    }
  });
});
