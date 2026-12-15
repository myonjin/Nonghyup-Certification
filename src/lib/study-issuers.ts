// Issuer navigation only. These links do not establish permission to republish exam content.
type StudyIssuer = { id: string; issuer: string; url: string; note?: string };

export const studyIssuers: readonly StudyIssuer[] = [
  {
    id: "linux-2",
    issuer: "한국정보통신진흥협회",
    url: "https://manager.ihd.or.kr/guidequestion.do",
    note: "2차 답안 공개 게시판 · 2604회 가답안 확인, 문제지 원문은 미확인",
  },
  {
    id: "computer-2",
    issuer: "대한상공회의소 자격평가사업단",
    url: "https://license.korcham.net/co/examguide02.do?cd=0103&mm=202",
    note: "공식 예제와 실기 연습 자료 · 상시시험 기출 비공개",
  },
  { id: "adsp", issuer: "한국데이터산업진흥원 데이터자격검정", url: "https://www.dataq.or.kr/" },
  {
    id: "fx-kbi-1",
    issuer: "한국금융연수원",
    url: "https://www.kbi.or.kr/platformWeb/Qual.do?cmd=openPage&p_iQlfn=09&pageName=qualInfo",
  },
  { id: "sqld", issuer: "한국데이터산업진흥원 데이터자격검정", url: "https://www.dataq.or.kr/" },
];
