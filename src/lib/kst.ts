// Calendar dates in this app are Asia/Seoul dates, stored and passed as "YYYY-MM-DD" strings
// so no timezone conversion can shift them by a day.
const KST = "Asia/Seoul";

export type Ymd = { year: number; month: number; day: number };

export function kstToday(now: Date = new Date()): Ymd {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: KST,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { year: get("year"), month: get("month"), day: get("day") };
}

// The 2027 edition opens on its planning year even before January in Seoul.
export function defaultScheduleYear(today = kstToday()): number {
  return Math.max(2027, today.year);
}

// The month the calendar shows: the address wins, then this month, then January of the planning year.
export function resolveMonth(y: number, m: number): { year: number; month: number } {
  const today = kstToday();
  const year = y >= 2000 && y <= 2100 ? y : defaultScheduleYear(today);
  const month = m >= 1 && m <= 12 ? m : year === today.year ? today.month : 1;
  return { year, month };
}

const pad = (n: number) => String(n).padStart(2, "0");

export function toIso({ year, month, day }: Ymd): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function kstTodayIso(now: Date = new Date()): string {
  return toIso(kstToday(now));
}

// Strict: returns null unless the string is a real calendar date.
export function parseIso(value: string): Ymd | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  return isRealDate(year, month, day) ? { year, month, day } : null;
}

export function isRealDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  return day <= daysInMonth(year, month);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

// 0 = Sunday. Calendar arithmetic in UTC is safe because the inputs are plain dates.
export function weekdayOf(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** 그날까지 남은 날 수. 오늘이면 0, 지난 날이면 음수. 날짜만 적은 글자는 UTC로 읽혀서 시간대에 밀리지 않는다. */
export function daysUntil(iso: string, todayIso: string): number {
  return Math.round((Date.parse(iso) - Date.parse(todayIso)) / 86_400_000);
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

export function formatKoreanDate(iso: string): string {
  const d = parseIso(iso);
  if (!d) return iso;
  return `${d.month}월 ${d.day}일(${WEEKDAYS[weekdayOf(d.year, d.month, d.day)] ?? ""})`;
}

export function formatKoreanFullDate(iso: string): string {
  const d = parseIso(iso);
  if (!d) return iso;
  return `${d.year}. ${d.month}. ${d.day}.`;
}

// A timestamp shown as Seoul wall-clock time.
export function formatKstDateTime(timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: KST,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}
