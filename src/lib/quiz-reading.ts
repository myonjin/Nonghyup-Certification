export const readingSizes = {
  기본: "text-base",
  크게: "text-lg",
  "더 크게": "text-xl",
};
export type ReadingSize = keyof typeof readingSizes;
const preferenceKey = "pq-quiz-reading-size-v1";

export function readQuizSize(): ReadingSize {
  try {
    const saved = window.localStorage.getItem(preferenceKey);
    if (saved === "크게" || saved === "더 크게") return saved;
  } catch {
    // Storage may be blocked in private browsing.
  }
  return "기본";
}

export function saveQuizSize(value: ReadingSize) {
  try {
    window.localStorage.setItem(preferenceKey, value);
  } catch {
    // The selected size still applies for the current study session.
  }
}
