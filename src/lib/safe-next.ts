/**
 * 로그인한 뒤 돌아갈 주소. 이 앱 안의 화면만 받는다.
 * 주소창의 ?next=에 다른 사이트를 적어 보내면 로그인 직후 그리로 보내질 수 있어서 막는다.
 */
export function safeNext(next: string): string {
  if (!next.startsWith("/") || /^\/[/\\]/.test(next)) return "/";
  try {
    const base = "https://app.invalid";
    const url = new URL(next, base);
    if (url.origin !== base || url.pathname === "/auth" || url.pathname === "/reset-password")
      return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}
