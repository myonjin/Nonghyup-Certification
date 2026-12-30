import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  List,
} from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  daysInMonth,
  defaultScheduleYear,
  formatKoreanDate,
  formatKstDateTime,
  kstToday,
  parseIso,
  toIso,
  weekdayOf,
} from "@/lib/kst";
import { formatPoints } from "@/lib/level";
import {
  CALENDAR_CERTS,
  CALENDAR_CERT_IDS,
  firstCalendarDate,
  scheduleId,
  scheduleTitle,
  approvedScheduleQuery,
  type ScheduleRow,
} from "@/lib/schedule";
import { pageHead } from "@/lib/seo";
import { studyIssuers } from "@/lib/study-issuers";
import { cn } from "@/lib/utils";

const searchSchema = z.object({
  y: z.number().int().default(0).catch(0),
  m: z.number().int().default(0).catch(0),
  cert: z.string().default("").catch(""),
  day: z.string().optional().catch(undefined),
});

function resolveMonth(y: number, m: number): { year: number; month: number } {
  const today = kstToday();
  const year = y >= 2000 && y <= 2100 ? y : defaultScheduleYear(today);
  const month = m >= 1 && m <= 12 ? m : year === today.year ? today.month : 1;
  return { year, month };
}

export const Route = createFileRoute("/calendar")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ year: resolveMonth(search.y, search.m).year }),
  loader: ({ context, deps }) => {
    if (typeof window !== "undefined") {
      void context.queryClient.prefetchQuery(approvedScheduleQuery(deps.year));
    }
  },
  head: () =>
    pageHead("일정 달력", "자격별 접수 시작·마감, 시험일과 발표일을 공식 출처와 함께 확인하세요."),
  component: CalendarPage,
  errorComponent: CalendarError,
  notFoundComponent: () => <p className="p-5 text-base">일정을 찾을 수 없습니다.</p>,
});

function CalendarError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main>
      <PageHeader title="일정 달력" />
      <div className="px-5">
        <p className="text-base text-muted-foreground">일정을 불러오지 못했습니다.</p>
        <Button
          size="touch"
          className="mt-4"
          onClick={() => {
            void router.invalidate();
            reset();
          }}
        >
          다시 시도
        </Button>
      </div>
    </main>
  );
}

const CALENDAR_TIERS = [...new Set(CALENDAR_CERTS.map((cert) => cert.points))];
const CALENDAR_DATES = [
  {
    key: "reg_start",
    label: "접수 시작",
    color: "bg-brand-green",
    badge: "bg-accent text-accent-foreground",
  },
  {
    key: "reg_end",
    label: "접수 마감",
    color: "bg-brand-gold",
    badge: "bg-brand-gold-soft text-brand-gold-ink",
  },
  {
    key: "exam_start",
    label: "시험일",
    color: "bg-red-600",
    badge: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200",
  },
  {
    key: "result_date",
    label: "발표일",
    color: "bg-blue-500",
    badge: "bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
  },
] as const;
type CalendarDate = (typeof CALENDAR_DATES)[number];

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const CONTROL =
  "h-11 min-w-0 w-full truncate rounded-xl border border-border bg-card px-3 text-[16px] font-semibold text-foreground outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-ring";

function sourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "공식 사이트";
  }
}

const EMPTY_SCHEDULE: ScheduleRow[] = [];

function CalendarPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { year, month } = resolveMonth(search.y, search.m);
  const certId = CALENDAR_CERT_IDS.has(search.cert) ? search.cert : "";
  const { data, isPending, isError, isFetching, refetch } = useQuery(approvedScheduleQuery(year));
  const [previousMonth, setPreviousMonth] = useState<number | null>(null);
  const today = kstToday();
  const todayIso = toIso(today);
  const monthPrefix = `${year}-${String(month).padStart(2, "0")}`;
  const annual = search.m === 13;
  const selectedDay = search.day;
  const activeDay =
    !annual && selectedDay?.startsWith(monthPrefix) && parseIso(selectedDay) ? selectedDay : null;
  const rows = data?.rows ?? EMPTY_SCHEDULE;
  const filteredRows = certId
    ? rows.filter((row) => scheduleId(row.cert_id) === scheduleId(certId))
    : rows;
  const period = annual ? `${year}-` : monthPrefix;
  const markersByDate = new Map<string, Set<CalendarDate>>();
  let nextDeadline: { row: ScheduleRow; date: string } | undefined;

  const monthDays = daysInMonth(year, month);
  const lastDay = toIso({ year, month, day: monthDays });
  const listed = filteredRows
    .flatMap((row) => {
      for (const marker of CALENDAR_DATES) {
        if (annual) break;
        const start = row[marker.key];
        if (!start) continue;
        const end = marker.key === "exam_start" ? (row.exam_end ?? start) : start;
        if (end < monthPrefix || start > lastDay) continue;
        for (let day = 1; day <= monthDays; day++) {
          const date = toIso({ year, month, day });
          if (date < start || date > end) continue;
          const markers = markersByDate.get(date) ?? new Set<CalendarDate>();
          markers.add(marker);
          markersByDate.set(date, markers);
        }
      }

      const deadline = row.reg_end;
      if (
        deadline?.startsWith(`${year}-`) &&
        deadline >= todayIso &&
        (!nextDeadline || deadline < nextDeadline.date)
      ) {
        nextDeadline = { row, date: deadline };
      }

      const date = firstCalendarDate(row, activeDay ?? period);
      return date ? [{ row, date }] : [];
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const go = (y: number, m: number, day?: string | null) => {
    void navigate({
      to: ".",
      search: (prev) => ({ ...prev, y, m, day: day ?? undefined }),
      resetScroll: false,
    });
  };
  const shift = (delta: number) => {
    const index = year * 12 + month - 1 + delta;
    go(Math.floor(index / 12), (index % 12) + 1);
  };

  const years = [
    ...new Set([today.year - 1, today.year, today.year + 1, defaultScheduleYear(today), year]),
  ]
    .filter((value) => value >= 2000 && value <= 2100)
    .sort((a, b) => a - b);
  const deadlineDate = nextDeadline && parseIso(nextDeadline.date);
  const daysToDeadline = deadlineDate
    ? Math.round(
        (Date.UTC(deadlineDate.year, deadlineDate.month - 1, deadlineDate.day) -
          Date.UTC(today.year, today.month - 1, today.day)) /
          86_400_000,
      )
    : null;

  return (
    <main>
      <PageHeader title="일정 달력" description="접수 시작·마감, 시험일과 발표일" />
      <div className="grid gap-2.5 px-4 sm:px-5">
        <div
          className="grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1"
          role="group"
          aria-label="일정 보기 방식"
        >
          <Button
            type="button"
            variant="ghost"
            aria-pressed={!annual}
            onClick={() => {
              if (annual) go(year, previousMonth ?? month);
            }}
            className={cn(
              "h-11 rounded-xl",
              !annual &&
                "bg-card font-bold text-primary shadow-xs hover:bg-card hover:text-primary",
            )}
          >
            <CalendarDays aria-hidden="true" />
            월간 달력
          </Button>
          <Button
            type="button"
            variant="ghost"
            aria-pressed={annual}
            onClick={() => {
              if (!annual) {
                setPreviousMonth(month);
                go(year, 13);
              }
            }}
            className={cn(
              "h-11 rounded-xl",
              annual && "bg-card font-bold text-primary shadow-xs hover:bg-card hover:text-primary",
            )}
          >
            <List aria-hidden="true" />
            연간 목록
          </Button>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <select
            aria-label="자격"
            value={certId}
            onChange={(e) => {
              const cert = e.target.value;
              void navigate({
                to: ".",
                search: (prev) => ({ ...prev, cert, day: undefined }),
                resetScroll: false,
              });
            }}
            className={CONTROL}
          >
            <option value="">전체 자격</option>
            {CALENDAR_TIERS.map((tier) => (
              <optgroup key={tier} label={`${formatPoints(tier)}점`}>
                {CALENDAR_CERTS.filter((cert) => cert.points === tier).map((cert) => (
                  <option key={cert.id} value={cert.id}>
                    {cert.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                aria-label="보기 기간 변경"
                className="h-11 rounded-xl bg-card px-3.5 font-semibold"
              >
                {annual ? `${year}년` : "기간 변경"}
                <ChevronDown aria-hidden="true" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              aria-label="보기 기간 변경"
              className="grid w-64 gap-3 rounded-2xl motion-reduce:animate-none"
            >
              <label className="grid gap-1 text-sm font-semibold text-muted-foreground">
                연도
                <select
                  value={year}
                  onChange={(e) => go(Number(e.target.value), annual ? 13 : month)}
                  className={CONTROL}
                >
                  {years.map((value) => (
                    <option key={value} value={value}>
                      {value}년
                    </option>
                  ))}
                </select>
              </label>
              {!annual ? (
                <label className="grid gap-1 text-sm font-semibold text-muted-foreground">
                  월
                  <select
                    value={month}
                    onChange={(e) => go(year, Number(e.target.value))}
                    className={CONTROL}
                  >
                    {MONTHS.map((value) => (
                      <option key={value} value={value}>
                        {value}월
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {!annual ? (
        <MonthGrid
          year={year}
          month={month}
          today={todayIso}
          selectedDay={activeDay}
          markersByDate={markersByDate}
          onSelect={(day) => go(year, month, day)}
          onShift={shift}
        />
      ) : null}

      {nextDeadline && deadlineDate && daysToDeadline !== null ? (
        <div className="mx-4 mt-3 sm:mx-5">
          <button
            type="button"
            onClick={() => go(deadlineDate.year, deadlineDate.month, toIso(deadlineDate))}
            className="flex min-h-14 w-full items-center gap-2.5 rounded-2xl bg-brand-gold-soft px-3 py-2.5 text-left text-brand-gold-ink transition-colors hover:bg-brand-gold/25 focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Clock3 className="size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold">
                가장 가까운 접수 마감 · {formatKoreanDate(nextDeadline.date)}
              </span>
              <span className="block truncate text-sm font-bold">
                {scheduleTitle(nextDeadline.row.cert_id)}
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-card px-2 py-1 text-xs font-bold tabular-nums">
              {daysToDeadline === 0 ? "오늘" : `D-${daysToDeadline}`}
            </span>
            <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <section className="mt-5 px-4 pb-8 sm:px-5" aria-labelledby="events-heading">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-2">
          <h2 id="events-heading" className="text-lg font-bold tracking-tight">
            {annual ? `${year}년 연간` : activeDay ? formatKoreanDate(activeDay) : `${month}월`}{" "}
            접수·시험·발표 일정
          </h2>
          {activeDay ? (
            <Button
              type="button"
              variant="ghost"
              className="h-11 px-2 text-primary"
              onClick={() => go(year, month)}
            >
              이번 달 전체
            </Button>
          ) : null}
        </div>
        <p className="sr-only" role="status">
          {isPending
            ? "접수·시험·발표 일정을 불러오는 중…"
            : `${listed.length}개 접수·시험·발표 일정`}
        </p>
        {isPending ? (
          <div aria-hidden="true" className="mt-1 space-y-2 rounded-2xl border bg-card p-4">
            <div className="h-4 w-2/5 rounded bg-muted" />
            <div className="h-3 w-1/2 rounded bg-muted" />
          </div>
        ) : listed.length > 0 ? (
          <ul className="mt-1 grid gap-2.5">
            {listed.map(({ row }) => (
              <EventCard key={row.id} row={row} highlighted={activeDay} />
            ))}
          </ul>
        ) : (
          <div
            data-testid="calendar-empty"
            className="mt-1 rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground"
          >
            {isError || data?.failed ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p>일정을 불러오지 못했어요.</p>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  disabled={isFetching}
                  onClick={() => void refetch()}
                >
                  {isFetching ? "불러오는 중" : "다시 시도"}
                </Button>
              </div>
            ) : !data?.configured ? (
              <p>일정 서버 연결 후 승인된 일정이 표시됩니다.</p>
            ) : (
              <p>
                {activeDay
                  ? "이날에는 접수·시험·발표 일정이 없어요."
                  : "이 기간에 공개된 접수·시험·발표 일정이 없어요."}
              </p>
            )}
          </div>
        )}
      </section>
    </main>
  );
}

function MonthGrid({
  year,
  month,
  today,
  selectedDay,
  markersByDate,
  onSelect,
  onShift,
}: {
  year: number;
  month: number;
  today: string;
  selectedDay: string | null;
  markersByDate: ReadonlyMap<string, ReadonlySet<CalendarDate>>;
  onSelect: (date: string | null) => void;
  onShift: (delta: number) => void;
}) {
  const leading = weekdayOf(year, month, 1);
  const days = daysInMonth(year, month);
  const cells = Math.ceil((leading + days) / 7) * 7;
  const monthTitle = `${year}년 ${month}월`;

  return (
    <section
      aria-label={`${monthTitle} 달력`}
      className="mx-3 mt-3 overflow-hidden rounded-3xl border border-brand-blue/15 bg-card shadow-sm sm:mx-5"
    >
      <div className="flex items-center justify-between bg-brand-blue px-1.5 py-1.5 text-white">
        <Button
          type="button"
          variant="ghost"
          size="touch-icon"
          aria-label="이전 달"
          disabled={year === 2000 && month === 1}
          className="hover:bg-white/20 hover:text-white focus-visible:ring-white"
          onClick={() => onShift(-1)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <h2 className="text-lg font-bold tabular-nums" aria-live="polite">
          {monthTitle}
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="touch-icon"
          aria-label="다음 달"
          disabled={year === 2100 && month === 12}
          className="hover:bg-white/20 hover:text-white focus-visible:ring-white"
          onClick={() => onShift(1)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>

      <div
        className="grid grid-cols-7 px-1.5 pt-1.5 text-center text-xs font-semibold text-muted-foreground"
        aria-hidden="true"
      >
        {WEEKDAYS.map((day, index) => (
          <span
            key={day}
            className={cn(
              "py-2",
              index === 0 && "text-destructive",
              index === 6 && "text-secondary-foreground",
            )}
          >
            {day}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-0.5 px-1.5 py-1">
        {Array.from({ length: cells }, (_, index) => {
          const day = index - leading + 1;
          if (day < 1 || day > days) return <span key={index} aria-hidden="true" />;

          const date = toIso({ year, month, day });
          const markers = CALENDAR_DATES.filter((marker) => markersByDate.get(date)?.has(marker));
          const selected = selectedDay === date;
          return (
            <button
              key={index}
              type="button"
              aria-pressed={selected}
              aria-current={date === today ? "date" : undefined}
              aria-label={`${month}월 ${day}일${markers.length ? `, ${markers.map(({ label }) => label).join("·")}` : ""}`}
              onClick={() => onSelect(selected ? null : date)}
              className={cn(
                "relative flex h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-sm font-semibold tabular-nums transition-colors hover:bg-muted focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring",
                index % 7 === 0 && "text-muted-foreground",
                index % 7 === 6 && "text-secondary-foreground",
                markers.length > 0 && "bg-brand-green/10",
                markers.some(({ key }) => key === "reg_end") && "bg-brand-gold/20",
                markers.some(({ key }) => key === "exam_start") &&
                  "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200",
                date === today && "font-bold ring-1 ring-inset ring-primary",
                selected && "bg-brand-blue text-white ring-0 hover:bg-brand-blue",
              )}
            >
              {day}
              <span aria-hidden="true" className="flex h-1.5 gap-0.5">
                {markers.map(({ key, color }) => (
                  <span
                    key={key}
                    className={cn("size-1.5 rounded-full", color, selected && "ring-1 ring-white")}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 border-t border-border px-2 py-2.5 text-xs font-medium text-muted-foreground">
        {CALENDAR_DATES.map(({ key, label, color }) => (
          <li key={key} className="flex items-center gap-1.5">
            <span className={cn("size-2 rounded-full", color)} aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}

function EventCard({ row, highlighted }: { row: ScheduleRow; highlighted: string | null }) {
  const application = studyIssuers.find(({ id }) => id === row.cert_id)?.application;
  return (
    <li className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-base leading-snug font-bold">{scheduleTitle(row.cert_id)}</p>
          {row.round_label ? (
            <p className="mt-0.5 text-sm text-muted-foreground">{row.round_label}</p>
          ) : null}
        </div>
        <a
          href={row.source_url}
          target="_blank"
          rel="noopener noreferrer"
          title={sourceHost(row.source_url)}
          className="-mt-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-1 text-xs font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
        >
          공식 출처
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </a>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2">
        {CALENDAR_DATES.map(({ key, label, badge }) => {
          const date = row[key];
          if (!date) return null;
          return (
            <div
              key={key}
              className={cn(
                "rounded-xl px-2.5 py-2",
                badge,
                (highlighted === date ||
                  (key === "exam_start" &&
                    highlighted &&
                    row.exam_end &&
                    date <= highlighted &&
                    highlighted <= row.exam_end)) &&
                  "ring-1 ring-current",
              )}
            >
              <dt className="text-xs font-semibold">{label}</dt>
              <dd className="text-sm font-bold tabular-nums">
                {formatKoreanDate(date)}
                {key === "exam_start" && row.exam_end && row.exam_end !== date
                  ? " ~ " + formatKoreanDate(row.exam_end)
                  : ""}
              </dd>
            </div>
          );
        })}
      </dl>
      {application && (
        <a
          href={application.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex min-h-11 items-center gap-1 rounded-lg text-sm font-semibold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
        >
          {application.label}
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </a>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        확인 {formatKstDateTime(row.source_checked_at)}
      </p>
    </li>
  );
}
