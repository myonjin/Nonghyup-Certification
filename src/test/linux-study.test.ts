import { describe, it, expect } from "vitest";
import { quizQuestionSchema } from "@/lib/quiz";
import { studyIssuers } from "@/lib/study-issuers";
import sets from "../../content/linux-master/questions.json";
import manifest from "@/lib/linux-study-sets.json";

describe("Linux Master 2 first exam content", () => {
  it("keeps all 187 imported questions and adds 20 clearly labeled OX questions", () => {
    const questions = sets.flatMap((s) => s.questions);
    expect(sets).toHaveLength(10);
    expect(questions).toHaveLength(207);
    expect(new Set(questions.map((q) => q.id)).size).toBe(207);
    expect(questions.filter((q) => q.source_id.startsWith("pdf-"))).toHaveLength(127);
    expect(questions.filter((q) => q.source_id.startsWith("summary-"))).toHaveLength(60);
    expect(questions.filter((q) => q.question_kind === "ox")).toHaveLength(20);
    expect(questions.filter((q) => q.explanation.includes("복원 문항 확인사항:"))).toHaveLength(32);
    for (const set of sets) {
      expect(set.cert_id).toBe("linux-2");
      expect(set.exam_year).toBeNull();
      expect(set.questions.length).toBeLessThanOrEqual(100);
      expect(new Set(set.questions.map((q) => q.question_no)).size).toBe(set.questions.length);
      expect(manifest.find((m) => m.id === set.id)?.count).toBe(set.questions.length);
      for (const q of set.questions)
        expect(quizQuestionSchema.safeParse(q).success, q.source_id).toBe(true);
    }
  });
});

describe("Linux Master 2 issuer links", () => {
  it("keeps official answer and study sources separate from exam registration", () => {
    const issuer = studyIssuers.find(({ id }) => id === "linux-2");
    expect(issuer?.url).toBe("https://manager.ihd.or.kr/guidequestion.do");
    expect(issuer?.syllabus?.url).toBe("https://manager.ihd.or.kr/noticeview.do?board_no=6169");
    expect(issuer?.application?.url).toBe("https://manager.ihd.or.kr/memaccept1.do");
    expect(issuer?.application?.label).toBe("KAIT 공식 시험접수 바로가기");
    expect(issuer?.application?.links).toContainEqual({
      label: "접수 FAQ",
      url: "https://manager.ihd.or.kr/questionlist.do",
    });
    expect(issuer?.application?.links).toContainEqual({
      label: "1차 온라인 응시 준비물·유의사항",
      url: "https://manager.ihd.or.kr/acceptnotice1.do",
    });
    expect(issuer?.application?.note).toContain(
      "2701회 1차: 2027.1.8 18:00(한국시간)까지 접수·결제 완료",
    );
    expect(issuer?.application?.note).toContain("접수 전 사진 등록 필수");
    expect(issuer?.application?.note).toContain("2년");
    expect(issuer?.application?.note).toContain("PC·스마트폰·웹캠·마이크 및 모니터 1대");
  });

  it("distinguishes the second-stage registration window from first-time candidate eligibility and fees", () => {
    const application = studyIssuers.find(({ id }) => id === "linux-2")?.application;
    expect(application?.note).toContain("2/1~2/12(18:00 마감, 한국시간)");
    expect(application?.note).toContain("2/3 합격 확인 후 2차 별도 접수 필요");
    expect(application?.note).toContain("1차 33,000원 + 2차 55,000원 = 88,000원");
    expect(application?.note).toContain("결제 정보이용료 별도");
    expect(application?.links).toContainEqual({
      label: "2027년 공식 시험일정",
      url: "https://manager.ihd.or.kr/guidecert1.do",
    });
    expect(application?.links).toContainEqual({
      label: "검정수수료·응시자격",
      url: "https://manager.ihd.or.kr/introducesubject1.do",
    });
  });
});
