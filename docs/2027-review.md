# 2027년 직원 자격가점 · 시험 일정 검토 기록

2026-12-30 한국시간 기준. 직원 자격가점은 사용자가 전달한 제29조와 별지 제15호 요약을 적용했다. 최신 사내 원문과 경과조치 제2조 제3항은 미확인이다. 채용 가점과 구분한다.

## 적용 범위

- 기존 66개 식별자와 취득 기록을 유지하고 정보처리기사·빅데이터분석기사·인간공학기사 3개를 추가했다. [국가기술자격법 시행규칙](https://www.law.go.kr/법령/국가기술자격법시행규칙) 별표 2가 내부 규정의 참조 기준이다. [별표 9의 종목표](https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110201&flSeq=159932385&gubun=#page=2)에서 211 정보기술과 251 안전관리를 대조했다. 세부 분야 정보가 없는 등급은 서로 한 계통으로 남는다. 건축사, 다른 분야 기사 및 선등록한 일반 기사와 개별 종목 중복은 별도 검토한다.
- 회계·여신1·PB·FRM·투자분석은 같은 계통 최고점 1건만 인정한다. 외환전문역 1종과 2종은 각각 0.5점, 같은 계통 상위 자격을 함께 소지하면 합계 최대 1점으로 해석했다. 컴퓨터활용능력과 농협 PC이용능력은 합산하지 않는다. PC이용능력 단독 배점 및 기타 어학시험 환산표는 제공되지 않아 신규 점수를 부여하지 않았다.
- 어학은 합격일로부터 3주년 전날까지로 해석했다. 2월 29일의 3주년은 2월 28일로 잡았다. 날짜가 없는 기존 어학 기록은 유지하되 재등록 전까지 점수에서 제외한다.
- [한국FP협회 ARPS](https://cyber.fpkorea.com/professional/arps.jsp)와 [한국금융연수원 은퇴설계전문가 Core](https://www.kbi.or.kr/platformWeb/Qual.do?cmd=openPage&p_iQlfn=26&pageName=qualTxxmInfo)를 구분한다. [CAMS](https://www.acams.org/ko/certifications/cams-certification)는 ACAMS가 발급한다. 내부 인정 명칭은 증서와 대조해야 한다.

## 검토 대기열

새 마이그레이션 세 개를 시간 순으로 적용하면 자격 원장, 순위 계산, 검토 대기열을 갱신한다. 운영 DB 적용 전 SQL을 검토한다. 일정 97건은 모두 pending이다. 관리자 화면에서 기존 승인 자료 및 회차별 공고를 확인한다. 마감이 다르면 승인하지 말고 올바른 날짜를 새로 입력한다. 비공식 자료만 확인된 경우 관리자 메모의 비교 자료와 공식 사이트를 함께 확인한다. 매경TEST 8회는 [공식 연간표](https://exam.mk.co.kr/online_main.php?MM=2%3A)와 일치하나 가점표에 없어 별도 참고 파일에만 제공한다.

| 자료 | 건수 | 검토 결과 |
| --- | ---: | --- |
| [KAIT](https://manager.ihd.or.kr/guidecert1.do) | 12 | 2급 8건 일치, 1급 4건 추가 |
| [국가데이터처](https://mods.go.kr/menu.es?mid=a10411020100) | 4 | 빅데이터분석기사 14·15회 필기 및 실기 일치. 서류 기한은 제공본 참고 |
| [Q-Net](https://www.q-net.or.kr/man004.do?ARTL_SEQ=5283125&BOARD_ID=Q001&gSite=Q&id=man00402&notiType=10) | 6 | 공고와 [계획 사본](https://ppm.lawschool.co.kr/nlawschool/board/Download.asp?boardName=pds&code=1943&fileIdx=92069&idx=119328) 및 별첨 2 대조. 실기 발표 후보일은 회차명에 병기하고 발표일 값은 비움 |
| [YBM](https://exam.toeic.co.kr/receipt/examSchList.php) | 26 | 정기접수 기준. 특별추가접수 제외, 두 점수 구간에 동일한 시험을 연결 |
| [한국금융연수원](https://www.kbi.or.kr/platformWeb/Qual.do?cmd=openPage&pageName=qualTestScheduleList) | 16 | 12건 공식 표 대조. 외환전문역 4건은 [보조 표](https://tp.wowpass.com/Notice/267147)와 공식 회차 재확인 필요 |
| [금융투자협회](https://license.kofia.or.kr/examInfo/examYearly.do) | 15 | [토마토패스](https://www.tomatopass.com/examplan/category/38.do) 및 [와우패스](https://tp.wowpass.com/FINANCE/Notice/267200) 참고. 공식 회차 재확인 필요 |
| [DataQ](https://www.dataq.or.kr/www/accept/schedule.do) | 18 | [위탁 자료](https://work.00data.kr/projects/R26BK01875752)와 [SQLD 회차표](https://cert.bbrrdream.com/c/SQLD.html) 등 참고. 3월 SQL 접수 마감 2월 5일과 10일 불일치. 검토용 값은 5일, 공식 확인 전 승인 보류 |

2026-12-30에 대기 중인 일정을 다시 대조했다.

- 금융투자협회 15건과 금융연수원 10건(외환전문역 6, 여신심사역 2, 국제금융역 1, CRA 1)은 위 두 기관의 공식 2027년 일정표와 모두 일치한다. 연수원 표의 11월 외환전문역 Ⅰ종은 59회로 적혀 있으나 Ⅱ종과 순서로 보아 60회다. 2026-12-03에 넣은 신용분석사 3건도 연수원 표와 일치한다.
- DataQ 12건은 공식 사이트가 자동 접근을 막아, 2026-11-27 시행 공고를 옮긴 [모아픽](https://moa-pick.com/exam/office/data-pro)과 [클럽스터디](https://weareclubstudy.com/tools/exam-schedule/sqld) 등 시험마다 두 곳 이상과 비교했다. 모두 대기 값과 같다. 2026-12-03에 넣어 공개한 값(예: SQLD 64회 접수 2월 15~19일)은 어디와도 맞지 않는다. 공식 표는 사람이 한 번 확인한다.
- 리눅스마스터 2급 2702회 2차 접수는 [클럽스터디](https://weareclubstudy.com/tools/exam-schedule/linux-master-2)의 5월 3~14일과 대기 값이 같다.
- 인간공학기사는 1~3회 모두 시행되고 접수·필기·발표일이 일치한다. 제3회 실기는 종목에 따라 11월 6일과 14일로 나뉘므로 시행계획 별첨 2에서 11월 6일이 맞는지 확인한다.

달력과 검토 대기 목록에는 1점 이하 자격과 1.5점인 여신심사역·신용분석사(금융연수원)만 올린다. 어학·국가기술자격(기술사·기사·산업기사)은 점수와 관계없이 뺀다(`src/lib/schedule.ts`의 `CALENDAR_CERTS`). DB에는 빅데이터분석기사 4건이 pending 상태로, 나머지가 approved 상태로 남아 있다. 인간공학기사를 다시 올리려면 위의 제3회 실기 날짜부터 확인한다.

[변액보험 IBT](https://exam.insure.or.kr/vrb/cbt/schd/overview)와 ARPS의 구체적 시험일은 미확인이다. [컴퓨터활용능력](https://license.korcham.net/co/examguide03.do?cd=0103&mm=202)은 개별 시험장 상시 일정으로 연간 고정일을 부여하지 않았다.
