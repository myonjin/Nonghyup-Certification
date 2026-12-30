/**
 * 서버가 화면을 아예 만들지 못했을 때 보내는 페이지 (src/server.ts, src/start.ts).
 * 이때는 styles.css를 쓸 수 없어서 색과 크기를 여기에 직접 적는다. 색은 styles.css의 토큰과 같은 이름,
 * 같은 값으로 두고(테스트가 비교한다), 말투와 모양은 components/MessageScreen과 맞춘다.
 */
export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="utf-8" />
    <title>화면을 불러오지 못했어요 | 승진퀘스트</title>
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <style>
      :root { color-scheme: light dark; --background: #f2f5f3; --foreground: #14202b; --muted-foreground: #4d5b66; --primary-fill: #0075bb; --primary: #0069a8; }
      @media (prefers-color-scheme: dark) {
        :root { --background: #0e1311; --foreground: #f1f5f3; --muted-foreground: #a6b3ac; --primary-fill: #0072b8; --primary: #74c0f2; }
      }
      * { box-sizing: border-box; }
      body { margin: 0; min-height: 100vh; min-height: 100dvh; display: grid; place-items: center; padding: 24px; background: var(--background); color: var(--foreground); font: 1rem/1.5 -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif; word-break: keep-all; text-align: center; }
      main { width: 100%; max-width: 288px; }
      h1 { margin: 0 0 8px; font-size: 1.25rem; line-height: 1.4; }
      p { margin: 0 0 24px; color: var(--muted-foreground); }
      a, button { display: flex; align-items: center; justify-content: center; width: 100%; min-height: 48px; padding: 10px 16px; border: 0; border-radius: 18px; font: inherit; font-weight: 700; text-decoration: none; cursor: pointer; touch-action: manipulation; }
      button { background: var(--primary-fill); color: #fff; }
      a { margin-top: 8px; color: var(--primary); }
      a:active, button:active { opacity: 0.7; }
      :focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
    </style>
  </head>
  <body>
    <main>
      <h1>화면을 불러오지 못했어요</h1>
      <p>잠시 후 다시 시도해 주세요.</p>
      <button type="button" onclick="location.reload()">다시 시도</button>
      <a href="/">내 레벨로 가기</a>
    </main>
  </body>
</html>`;
}
