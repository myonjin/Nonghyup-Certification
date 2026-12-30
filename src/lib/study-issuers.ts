// Issuer navigation only. These links do not establish permission to republish exam content.
type StudyIssuer = {
  id: string;
  issuer: string;
  url: string;
  note?: string;
  syllabus?: { label: string; url: string; note?: string };
  application?: {
    label: string;
    url: string;
    note: string;
    links: readonly { label: string; url: string }[];
  };
};

export const studyIssuers: readonly StudyIssuer[] = [
  {
    id: "linux-2",
    issuer: "한국정보통신진흥협회",
    url: "https://manager.ihd.or.kr/guidequestion.do",
    note: "2차 답안 공개 게시판 · 문제지가 아닌 답안 자료",
    application: {
      label: "KAIT 공식 시험접수 바로가기",
      url: "https://manager.ihd.or.kr/memaccept1.do",
      links: [
        { label: "접수 FAQ", url: "https://manager.ihd.or.kr/questionlist.do" },
        {
          label: "1차 온라인 응시 준비물·유의사항",
          url: "https://manager.ihd.or.kr/acceptnotice1.do",
        },
        {
          label: "2027년 공식 시험일정",
          url: "https://manager.ihd.or.kr/guidecert1.do",
        },
        {
          label: "검정수수료·응시자격",
          url: "https://manager.ihd.or.kr/introducesubject1.do",
        },
      ],
      note: "2701회 1차: 2027.1.8 18:00(한국시간)까지 접수·결제 완료 · 접수 전 사진 등록 필수 · 1차 합격 유효기간(2년) 내에는 2차만 접수 가능 · 1차 응시: PC·스마트폰·웹캠·마이크 및 모니터 1대 필요 · 2027년 2701회 2차 접수는 2/1~2/12(18:00 마감, 한국시간). 이번 1차 응시자는 2/3 합격 확인 후 2차 별도 접수 필요. 2701회부터 응시료 1차 33,000원 + 2차 55,000원 = 88,000원(결제 정보이용료 별도).",
    },
    syllabus: {
      label: "리눅스마스터 2급 1차 핵심 개념 가이드 (Rocky Linux 9)",
      url: "https://manager.ihd.or.kr/noticeview.do?board_no=6169",
    },
  },
  {
    id: "computer-2",
    issuer: "대한상공회의소 자격평가사업단",
    url: "https://license.korcham.net/co/examguide02.do?cd=0103&mm=202",
    note: "공식 예제와 실기 연습 자료 · 상시시험 기출 비공개",
    application: {
      label: "대한상공회의소 상시시험장 조회",
      url: "https://license.korcham.net/ex/dailyExamPlaceConf.do",
      note: "2027년 접수 1월 4일부터 · 첫 필기·실기 시험 1월 8일부터 (지역별 개설 일정 상이). 2026.12.30 18:00~2027.1.4 00:00(한국시간) 홈페이지·접수시스템·코참패스 점검 예정. 2027년 1월 시험 개설 예시: 서울 1/4 00:00, 부산·대구·안양과천 1/4 10:00, 광명 1/5 10:00 이후. 지역별 최신 공지 확인. 상시시험은 선착순 마감이며 시험일 최소 4일 전까지 접수해야 합니다. 예: 2027년 1월 8일 시험이 해당 지역에 개설되고 자리가 남아 있다면 1월 4일까지 접수.",
      links: [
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
      ],
    },
    syllabus: {
      label: "2027~2029년 컴활 2급 출제기준과 개편 대조표",
      url: "https://license.korcham.net/customer/materialview.do?flag=0103&num=320236",
      note: "2027년부터 필기 컴퓨터 일반은 Windows 11 기준 및 AI 기초·윤리 추가. 실기 Excel 2021과 함수 출제 범위는 유지돼 기존 실기 연습을 이어가도 됩니다.",
    },
  },
  { id: "adsp", issuer: "한국데이터산업진흥원 데이터자격검정", url: "https://www.dataq.or.kr/" },
  {
    id: "fx-kbi-1",
    issuer: "한국금융연수원",
    url: "https://www.kbi.or.kr/platformWeb/Qual.do?cmd=openPage&p_iQlfn=09&pageName=qualInfo",
  },
  { id: "sqld", issuer: "한국데이터산업진흥원 데이터자격검정", url: "https://www.dataq.or.kr/" },
];
