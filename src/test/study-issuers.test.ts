import { describe, expect, it } from "vitest";
import { studyIssuers } from "@/lib/study-issuers";

describe("official computer skills level 2 navigation", () => {
  it("summarizes the official 2027 syllabus changes without replacing existing practical study", () => {
    const note = studyIssuers.find(({ id }) => id === "computer-2")?.syllabus?.note;
    expect(note).toContain("Windows 11");
    expect(note).toContain("AI 기초·윤리");
    expect(note).toContain("Excel 2021과 함수 출제 범위는 유지");
  });

  it("distinguishes the year-end outage from local January opening times", () => {
    const note = studyIssuers.find(({ id }) => id === "computer-2")?.application?.note;
    expect(note).toContain("2026.12.30 18:00~2027.1.4 00:00(한국시간)");
    expect(note).toContain("홈페이지·접수시스템·코참패스 점검 예정");
    expect(note).toContain("서울 1/4 00:00");
    expect(note).toContain("부산·대구·안양과천 1/4 10:00");
    expect(note).toContain("광명 1/5 10:00 이후");
  });

  it("states the rolling registration deadline without promising a seat or a fixed closing hour", () => {
    const note = studyIssuers.find(({ id }) => id === "computer-2")?.application?.note;
    expect(note).toContain("선착순 마감");
    expect(note).toContain("시험일 최소 4일 전까지");
    expect(note).toContain("1월 8일 시험이 해당 지역에 개설되고 자리가 남아 있다면 1월 4일까지");
    expect(note).not.toContain("1월 4일 18:00");
  });

  it("keeps the examples and syllabus separate from the public exam-center finder and registration", () => {
    const issuer = studyIssuers.find(({ id }) => id === "computer-2");
    expect(issuer?.url).toBe("https://license.korcham.net/co/examguide02.do?cd=0103&mm=202");
    expect(issuer?.syllabus?.url).toBe(
      "https://license.korcham.net/customer/materialview.do?flag=0103&num=320236",
    );
    expect(issuer?.application?.label).toBe("대한상공회의소 상시시험장 조회");
    expect(issuer?.application?.url).toBe("https://license.korcham.net/ex/dailyExamPlaceConf.do");
    expect(issuer?.application?.note).toContain("지역별 개설 일정 상이");
    expect(issuer?.application?.links).toEqual([
      {
        label: "지역별 시험장·접수 안내",
        url: "https://license.korcham.net/customer/sangwiGuide.do",
      },
      {
        label: "공식 원서접수 방법·접수 기한",
        url: "https://license.korcham.net/ex/examInfo1.do",
      },
      {
        label: "상시시험 접수 (로그인 필요)",
        url: "https://license.korcham.net/ex/dailyExam_join.do",
      },
      {
        label: "2027년 상시시험 시작 공지",
        url: "https://license.korcham.net/customer/noticeview.do?num=267646",
      },
      {
        label: "2026년 연말 시스템 점검 공지",
        url: "https://license.korcham.net/customer/noticeview.do?num=269326&pg=1&search=&word=",
      },
    ]);
  });
});
