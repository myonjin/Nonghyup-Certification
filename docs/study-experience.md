# 학습 관리 UX

문제집을 고르면 학습 현황과 이어풀기, 안 푼 문제, 남은 오답, 북마크, 전체 새로 풀기를 제공한다.
새 회차는 이전 회차의 이어풀기만 대체한다. 누적 시도·오답 횟수·북마크는 유지한다.
오답 목록은 마지막 답이 틀린 문제이며, 다시 맞히면 남은 오답에서 빠져 복습 완료로 이동한다.
이번 회차 결과와 문제집 전체 진도는 별도 지표다. 정답·해설은 제출 후 보여주고 다음 버튼으로 넘어간다.
10문제씩 학습, 문제 순서 섞기, 복습 노트 검색과 해설 펼치기를 제공한다.

현재 자동 저장은 localStorage이며 계정/비회원, 문제집, 선택한 문제 유형별로 분리한다.
계정 간 기록 합산 또는 기기 동기화는 하지 않는다. 브라우저 데이터 삭제 시 기록도 사라진다.
저장 차단/용량 부족이면 경고를 표시하고 현재 메모리에서만 계속 학습한다.
원문·보기·정답이 변경된 문항은 기존 기록과 해당 이어풀기를 무효화해 오래된 정답이 남지 않게 한다.
배포 전 기존 메모리 전용 풀이 기록을 소급 복구하지 않는다.
set 검색 파라미터로 문제집을 유지하고, 새로고침 후 이어풀기 버튼으로 복원한다.
공식 성적·승진 점수·통신연수 통과 여부와 연결하지 않는다.

## 참고한 흐름
- 원본 리눅스 스터디: per-question attempts, wrongCount, lastCorrect와 bookmarks.
- Quizlet 학습 상태별 학습: https://help.quizlet.com/hc/en-us/articles/360048803491-Using-Progress-for-targeted-studying
- Quizlet 북마크 학습: https://help.quizlet.com/hc/en-us/articles/360031172312-Studying-most-missed-terms-with-stars
- Duolingo 실수 복습: https://blog.duolingo.com/guide-to-duolingo-practice-hub/
