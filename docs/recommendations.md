# 다음 자격증 추천

자료 검토일: 2026-12-03. 순서 데이터: `src/lib/recommendations.ts`.

## 판단 기준

금융 업무 경험이 있으나 IT·회계 자격 공부는 처음인 직장인을 기본 대상으로 한다.
시험 범위, 선행 지식, 계산·실기 부담을 비교한 **편집상 추정 순서**다.
실측 합격률, 평균 수험 기간, 공식 기관의 난이도 등급으로 표현하지 않는다.
동일 구간의 순서도 잠정적인 선택이며 개인별 경험에 따라 달라진다.
2027년 시험 규정이 모두 확인되었다는 의미가 아니다.

- 레벨표의 0.5·1점 중 어학, 전문자격, 기사 제외: 40개.
- 32개에 추천 순서와 사유를 부여하고 8개는 내부 자료·정확한 종목 등의 확인 전까지 보류.
- 취득 조건이 있는 자격은 기본 추천에서 빠진다. 사용자가 포함해도 조건 문구를 계속 표시한다.
- 자격 소지 여부만으로 교육 이수·실무경력 등 모든 조건을 충족했다고 추정하지 않는다.
- 보유 자격, 이미 담은 퀘스트, 같은 계열 상위 자격 때문에 점수가 안 오르는 자격은 제외한다.
- 점수 계산은 `computeGain`을 사용해 최고 등급만 반영하고 10점 상한을 적용한다.
- 표기 점수는 각 후보를 현재 보유 자격에 추가할 때의 증가분이다. 담은 퀘스트 전체의 합산 결과는 기존 승진 경로에서 계산한다.
- 내 자격/퀘스트 조회 실패 또는 로딩 중에는 보유 자격이 없다고 간주해 추천하지 않는다.
- 일정 수집·캘린더 대상 범위는 변경하지 않는다. 추천 1점 자격에 캘린더 링크를 임의로 추가하지 않는다.

## 참고 자료와 한계

아래 자료는 과목·시험 방식·조건을 설명한다. 기관이 앱의 추천 순위를 제시하거나 보증하는 것은 아니다.
원문 또는 검색에 제공된 해당 기관의 본문을 검토했다. DataQ 일부 원문은 열리지 않아 보조 자료를 사용했으며 화면에도 고지한다.

| 대상                                                    | 자료                                                                                                                                                   | 확인한 범위                                                                       |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| 컴활 1·2급                                              | [대한상공회의소](https://license.korcham.net/co/examguide.do?cd=0103&mm=202)                                                                           | 응시제한, 필기·실기 과목, 1급 DB 실기 추가                                        |
| 리눅스 1·2급                                            | [KAIT](https://manager.ihd.or.kr/introducesubject1.do)                                                                                                 | 1차·2차, 1급 작업형, 2급 객관식                                                   |
| 외환 1·2종                                              | [금융연수원 1종 안내](https://www.kbi.or.kr/platformWeb/Qual.do?cmd=openPage&p_iQlfn=09&pageName=qualInfo)                                             | 1종 과목·응시제한 없음, 1·2종 별개 자격                                           |
| FP                                                      | [금융연수원](https://www.kbi.or.kr/platformWeb/Qual.do?cmd=openPage&p_iQlfn=04&pageName=qualInfo)                                                      | 자산관리 분야와 시험 범위                                                         |
| 국제금융역                                              | [금융연수원](https://www.kbi.or.kr/platformWeb/Qual.do?cmd=openPage&p_iQlfn=03&pageName=qualInfo)                                                      | 국제금융·외환·영어 관련 범위                                                      |
| CPB                                                     | [금융연수원](https://www.kbi.or.kr/platformWeb/Qual.do?cmd=openPage&p_iQlfn=25&pageName=qualInfo)                                                      | FP·AFPK·CFP 또는 지정 연수, 2차 교육                                              |
| CRA                                                     | [금융연수원](https://www.kbi.or.kr/platformWeb/Qual.do?cmd=openPage&mobile_yn=Y&p_iQlfn=05&pageName=qualInfo)                                          | 1·2차, 실무교육·경력 등 최종 취득 조건                                            |
| 회계관리·재경관리사                                     | [삼일 시험관리규정](https://www.samilexam.com/exam-info/regulation), [과목 안내](https://www.samilexam.com/usr/greeting.do)                            | 재무·세무회계, 재경관리사 원가관리회계 추가                                       |
| 투자권유자문인력·투자자산운용사·금융투자분석사·국내 FRM | [금융투자협회](https://license.kofia.or.kr/examInfo/examInfo.do)                                                                                       | 시험 안내와 자문인력 투자자 보호 교육 조건. 여러 자격이 같은 화면의 탭으로 구성됨 |
| ARPS                                                    | [한국FP협회](https://cyber.fpkorea.com/mobile/arps.jsp)                                                                                                | 교육 수료 후 시험 합격, 은퇴설계 범위                                             |
| AFPK                                                    | [한국재무설계협회](https://www.ifpk.org/?mnu_usn=38)                                                                                                   | 지정 교육과정 수료 조건                                                           |
| 기술신용평가사                                          | [기술보증기금](https://tca.kibo.or.kr/any/main/applyInfo.do)                                                                                           | 급수별 자격·경력 조건; 사용자의 충족 여부는 미확인                                |
| 국제무역사                                              | [한국무역협회](https://newtradecampus.kita.net/page/user_certificate_exam1)                                                                            | 무역실무·과목 범위                                                                |
| 신용관리사                                              | [민간자격정보서비스](https://www.pqi.or.kr/inf/qul/infQulBasDetail.do?qulId=584)                                                                       | 신용·채권관리 직무 범위                                                           |
| CDCS                                                    | [LIBF](https://www.walbrook.ac.uk/libf/professional-qualifications/trade-and-transaction-banking/certificate-for-documentary-credit-specialists-cdcs/) | 신용장·서류 심사 범위                                                             |
| CAMS                                                    | [ACAMS](https://www.acams.org/en/certifications/cams-certification)                                                                                    | 40학점 등 응시조건                                                                |
| ADsP·ADP                                                | [서울사이버대학교 보조 안내](https://xai.iscu.ac.kr/html/curriculum/certificate.asp?tab=cont2)                                                         | 분석 기초와 전문가 실기·응시요건. 자격 유형 등 모든 설명을 그대로 채택하지 않음   |
| SQLD·SQLP                                               | [DataQ 안내](https://www.dataq.or.kr/www/sub/a_04.do)                                                                                                  | 원문 접근 제한. SQL 기초/전문가 구분의 잠정 추정이며 세부 최신 조건 재확인 필요   |
| DAsP·DAP                                                | [민간자격정보서비스](https://www.pqi.or.kr/inf/qul/infQulBasDetail.do?searchQulId=478)                                                                 | 데이터아키텍처 직무 범위. 최신 시험 방식은 DataQ 재확인 필요                      |

## 순위 보류

산업기사는 세부 종목에 따라 시험·조건이 크게 다르므로 하나의 난이도로 묶지 않는다.
농협 내부 자격 3개와 제안 등급 2개는 내부 교육·평가 자료 확인 전까지 보류한다.
변액보험판매관리사는 [생명보험협회 판매자격시험](https://exam.insure.or.kr/vrb/cbt/schd/legal)과 명칭·인정 관계가 확정되지 않아 대체해 추천하지 않는다.
한국투자애널리스트는 최신 시행·발급기관을 확인하지 못해 순위를 매기지 않는다.

## 지니's plan

위의 추천 순서와는 별개로, 이 앱을 만든 사람이 직접 고른 10점 코스다. 순서 데이터는 `src/lib/genie-plan.ts`, 화면은 `src/components/GeniePlan.tsx`.

| 캠프  | 자격                                                                 | 여기까지 |
| ----- | -------------------------------------------------------------------- | -------- |
| 1캠프 | 정보처리기사, SQLD, ADsP, 은퇴설계전문가, 컴활 2급, 리눅스마스터 2급 | 3.5점    |
| 2캠프 | DAsP, 신용관리사                                                     | 4.5점    |
| 3캠프 | 변액보험판매관리사, 펀드·증권·파생상품투자권유자문인력               | 8.5점    |
| 정상  | 인간공학기사, 토익 600점                                             | 10점     |

- 추천 순서에서 뺀 기사, 어학, 변액보험판매관리사도 들어 있다. 만든 사람의 선택이며, 난이도 순위나 기관의 보증이 아니다.
- 딴 자격은 등산로에서 빼고 "등산완료"에 모은다. 남은 것끼리 1캠프부터 번호를 다시 매기고, 10점이 되는 캠프가 정상이다.
- "여기까지 N점"은 코스에 없는 자격까지 넣은 그 사람의 점수다. 같은 계열의 자격이 있어 점수가 오르지 않는 것은 코스에서 뺀다.
- 내 자격을 불러오는 중이거나 실패하면 등산로를 그리지 않는다(아무것도 안 땄다고 보고 그리지 않는다).
- 토익은 3년만 인정돼서 맨 끝에 둔다.
- 퀘스트에는 자격마다 별을 눌러 하나씩 담고 뺀다. 캠프를 통째로 담는 버튼은 한 번에 너무 많이 담겨서 뺐다.

## 갱신

2027년 시행 공고, 응시·취득 조건 변경, 사용자의 실제 수험 피드백을 확인하면 해당 사유·출처·검토일을 함께 갱신한다.
후기를 사용할 경우 전공·업무 경험·주당 학습량을 구분한다. 교육 이수 시간을 합격까지 필요한 공부 시간으로 바꾸어 표기하지 않는다.
