export const OFFLINE = "인터넷에 연결되지 않았어요. 연결을 확인하고 다시 눌러 주세요.";

/** 인터넷이 끊겨서 난 오류인지. 이때는 이어서 보내도 모두 실패한다 */
export function isOffline(error: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const message = error instanceof Error ? error.message : "";
  return /failed to fetch|load failed|networkerror|network request/i.test(message);
}

/**
 * 저장·삭제가 실패했을 때 보여 줄 말. 서버나 브라우저의 영어 오류("Failed to fetch")를 그대로 보여 주지 않는다.
 * 앱이 직접 쓴 한국어 안내("이미 등록한 과목이에요")는 그대로 둔다.
 */
export function friendlyError(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : "";
  if (/[가-힣]/.test(message)) return message;
  return isOffline(error) ? OFFLINE : fallback;
}
