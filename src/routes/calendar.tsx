import { useQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  stripSearchParams,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { PageHeader } from "@/components/PageHeader";
import { SearchField } from "@/components/SearchField";
import { Segmented } from "@/components/Segmented";
import { Bone, CALENDAR_NOTE, CalendarSkeleton, Loading, RowBones } from "@/components/Skeletons";
import { Button } from "@/components/ui/button";
import { getCert, searchCatalog } from "@/lib/catalog";
import {
  daysInMonth,
  daysUntil,
  defaultScheduleYear,
  formatKoreanDate,
  formatKstDateTime,
  kstToday,
  parseIso,
  resolveMonth,
  toIso,
  weekdayOf,
} from "@/lib/kst";
import { formatPoints } from "@/lib/level";
import {
  CALENDAR_CERTS,
  CALENDAR_CERT_IDS,
  SCHEDULE_SORTS,
  approvedScheduleQuery,
  firstCalendarDate,
  registrationStatus,
  scheduleId,
  scheduleTitle,
  sortSessions,
  uniqueSessions,
  type ScheduleRow,
  type ScheduleSort,
} from "@/lib/schedule";
import { pageHead } from "@/lib/seo";
import { studyIssuers } from "@/lib/study-issuers";
import { cn } from "@/lib/utils";

const searchSchema = z.object({
  y: z.number().int().default(0).catch(0),
  m: z.number().int().default(0).catch(0),
  cert: z.string().default("").catch(""),
  day: z.string().optional().catch(undefined),
  // 연간 목록에서만 쓴다
  q: z.string().default("").catch(""),
  sort: z.enum(["deadline", "exam", "points"]).default("deadline").catch("deadline"),
});
type CalendarSearch = z.output<typeof searchSchema>;

export const Route = createFileRoute("/calendar")({
  validateSearch: searchSchema,
  search: {
    middlewares: [stripSearchParams({ y: 0, m: 0, cert: "", q: "", sort: "deadline" })],
  },
  loaderDeps: ({ search }) => ({ year: resolveMonth(search.y, search.m).year }),
  loader: ({ context, deps }) => {
    if (typeof window !== "undefined") {
      void context.queryClient.prefetchQuery(approvedScheduleQuery(deps.year));
    }
  },
  head: () =>
    pageHead("일정 달력", "자격별 접수 시작·마감, 시험일과 발표일을 공식 출처와 함께 확인하세요."),
  pendingComponent: CalendarSkeleton,
  component: CalendarPage,
  errorComponent: CalendarError,
  notFoundComponent: () => <p className="p-5 text-base">일정을 찾을 수 없어요.</p>,
});

function CalendarError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main>
      <PageHeader title="일정 달력" description={CALENDAR_NOTE} />
      <div className="mx-4 rounded-2xl bg-card p-5">
        <p className="text-15 text-muted-foreground">일정을 불러오지 못했어요.</p>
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
// 색만으로 구별하지 않게 모양도 다르게 한다: 시작은 동그라미, 마감은 마름모, 시험은 막대, 발표는 빈 동그라미
// column: PC의 연간 목록에서 같은 날짜끼리 세로로 맞는 칸. 날짜가 빠진 일정이 있어도 칸이 밀리지 않는다
const CALENDAR_DATES = [
  {
    key: "reg_start",
    label: "접수 시작",
    mark: "size-1.5 rounded-full bg-brand-green",
    markOn: "bg-on-fill",
    cell: "bg-accent",
    badge: "bg-accent text-accent-foreground",
    column: "@4xl:col-start-1",
  },
  {
    key: "reg_end",
    label: "접수 마감",
    mark: "size-1.5 rotate-45 rounded-[1px] bg-brand-gold-ink",
    markOn: "bg-on-fill",
    cell: "bg-brand-gold-soft",
    badge: "bg-brand-gold-soft text-brand-gold-ink",
    column: "@4xl:col-start-2",
  },
  {
    key: "exam_start",
    label: "시험일",
    mark: "h-1.5 w-2.5 rounded-full bg-destructive",
    markOn: "bg-on-fill",
    cell: "bg-destructive-weak text-destructive",
    badge: "bg-destructive-weak text-destructive",
    column: "@4xl:col-start-3",
  },
  {
    key: "result_date",
    label: "발표일",
    mark: "size-2 rounded-full border-2 border-primary",
    markOn: "border-on-fill",
    cell: "bg-secondary",
    badge: "bg-secondary text-secondary-foreground",
    column: "@4xl:col-start-4",
  },
] as const;
type CalendarDate = (typeof CALENDAR_DATES)[number];
/** 하루에 놓이는 일정 하나: 어떤 날(접수·시험·발표)이고 어느 자격인지 */
type DayMark = { marker: CalendarDate; row: ScheduleRow };
/** 하루에 여러 일정이 겹치면 칸의 바탕은 먼저 챙겨야 하는 것을 따른다 */
const CELL_ORDER = ["exam_start", "reg_end", "reg_start", "result_date"] as const;
/** 넓은 달력에서 한 칸에 이름까지 적는 일정 수. 나머지는 몇 건인지만 적고 오른쪽 목록에서 본다 */
const NAMED_PER_DAY = 2;

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const VIEWS = [
  ["month", "월간 달력"],
  ["year", "연간 목록"],
] as const;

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
  const query = annual ? search.q.trim() : "";
  const found = query ? new Set(searchCatalog({ q: query }).map((cert) => cert.id)) : null;
  const filteredRows = uniqueSessions(
    rows.filter(
      (row) =>
        (!certId || scheduleId(row.cert_id) === scheduleId(certId)) &&
        (!found || found.has(row.cert_id)),
    ),
  );
  const period = annual ? `${year}-` : monthPrefix;
  const firstDay = `${monthPrefix}-01`;
  const lastDay = toIso({ year, month, day: daysInMonth(year, month) });
  const marksByDate = new Map<string, DayMark[]>();
  let nextDeadline: { row: ScheduleRow; date: string } | undefined;

  const inPeriod = filteredRows
    .flatMap((row) => {
      if (!annual)
        for (const marker of CALENDAR_DATES) {
          const start = row[marker.key];
          if (!start) continue;
          // 시험만 며칠에 걸칠 수 있다. 이 달에 걸친 날마다 표시한다
          const end = marker.key === "exam_start" ? (row.exam_end ?? start) : start;
          if (end < firstDay || start > lastDay) continue;
          const to = Number((end > lastDay ? lastDay : end).slice(8));
          for (let day = start < firstDay ? 1 : Number(start.slice(8)); day <= to; day++) {
            const date = toIso({ year, month, day });
            marksByDate.set(date, [...(marksByDate.get(date) ?? []), { marker, row }]);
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
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(({ row }) => row);
  const listed = annual ? sortSessions(inPeriod, search.sort, todayIso) : inPeriod;

  // 달을 넘기거나 날짜를 고를 때마다 기록을 쌓지 않는다. 쌓으면 뒤로 가기가 지난 달을 하나씩 되짚는다.
  const update = (patch: Partial<CalendarSearch>) => {
    void navigate({
      to: ".",
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
      resetScroll: false,
    });
  };
  const go = (y: number, m: number, day?: string | null) => update({ y, m, day: day ?? undefined });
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
  const daysToDeadline = nextDeadline ? daysUntil(nextDeadline.date, todayIso) : null;

  return (
    <main>
      <PageHeader title="일정 달력" description={CALENDAR_NOTE} />
      <div className="grid gap-2 px-4 pc:flex pc:flex-wrap pc:gap-3">
        <Segmented
          className="pc:w-80"
          label="일정 보기 방식"
          value={annual ? "year" : "month"}
          options={VIEWS}
          onChange={(view) => {
            if (view === "year") {
              setPreviousMonth(month);
              go(year, 13);
            } else go(year, previousMonth ?? month);
          }}
        />
        <div className="flex gap-2 pc:gap-3">
          <Picker
            label="자격"
            value={certId}
            // 자격 고르기와 검색은 나중에 한 것만 남긴다. 둘이 어긋나 목록이 비는 일이 없다
            onChange={(cert) => update({ cert, q: "", day: undefined })}
            className="flex-1 pc:w-64 pc:flex-none"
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
          </Picker>
          {annual ? (
            <Picker label="연도" value={year} onChange={(value) => go(Number(value), 13)}>
              {years.map((value) => (
                <option key={value} value={value}>
                  {value}년
                </option>
              ))}
            </Picker>
          ) : null}
        </div>
        {annual ? (
          <div className="pc:min-w-64 pc:flex-1">
            <SearchField
              className="pc:min-h-12.5"
              label="자격 이름 검색"
              placeholder="자격 이름 검색 (예: 컴활)"
              value={search.q}
              onChange={(q) => update({ q, cert: "" })}
            />
          </div>
        ) : null}
      </div>

      {/* PC: 왼쪽에 큰 달력, 오른쪽에 가까운 마감과 그 달의 일정. 연간 목록은 한 단으로 넓게 쓴다 */}
      <div
        className={cn(
          !annual &&
            "pc:mt-5 pc:grid pc:grid-cols-[minmax(0,1fr)_340px] pc:grid-rows-[auto_1fr] pc:items-start pc:gap-x-5 pc:px-4",
        )}
      >
        {!annual ? (
          <MonthGrid
            year={year}
            month={month}
            years={years}
            today={todayIso}
            selectedDay={activeDay}
            marksByDate={marksByDate}
            onSelect={(day) => go(year, month, day)}
            onMonth={go}
            onShift={shift}
          />
        ) : null}

        {/* 연간 목록은 맨 위 카드가 곧 가장 가까운 마감이라 따로 알리지 않는다 */}
        {annual ? null : isPending ? (
          <Bone className="mx-4 mt-3 h-16 rounded-2xl pc:col-start-2 pc:m-0" />
        ) : nextDeadline && deadlineDate && daysToDeadline !== null ? (
          <div className="mx-4 mt-3 pc:col-start-2 pc:m-0">
            <button
              type="button"
              onClick={() => go(deadlineDate.year, deadlineDate.month, toIso(deadlineDate))}
              className="press flex min-h-16 w-full items-center gap-3 rounded-2xl bg-brand-gold-soft px-4 py-2.5 text-left text-brand-gold-ink [--press:0.985]"
            >
              <Clock3 className="size-5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold">
                  가장 가까운 접수 마감 · {formatKoreanDate(nextDeadline.date)}
                </span>
                <span className="block text-15 font-bold wrap-anywhere">
                  {scheduleTitle(nextDeadline.row.cert_id)}
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-card px-2.5 py-1 text-xs font-bold tabular-nums">
                {daysToDeadline === 0 ? "오늘" : `D-${daysToDeadline}`}
              </span>
              <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        <section
          className={cn("mt-5 px-4", !annual && "pc:col-start-2 pc:px-0")}
          aria-labelledby="events-heading"
        >
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-2 px-1">
            <h2 id="events-heading" className="text-lg font-extrabold tracking-tight">
              {annual ? `${year}년 연간` : activeDay ? formatKoreanDate(activeDay) : `${month}월`}{" "}
              일정
            </h2>
            {annual ? (
              <Picker
                label="정렬"
                value={search.sort}
                onChange={(sort) => update({ sort: sort as ScheduleSort })}
                plain
              >
                {SCHEDULE_SORTS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Picker>
            ) : activeDay ? (
              <Button
                type="button"
                variant="ghost"
                className="-mr-3 px-3 text-primary"
                onClick={() => go(year, month)}
              >
                이번 달 전체
              </Button>
            ) : null}
          </div>
          <p className="sr-only" role="status">
            {isPending ? "일정을 불러오는 중…" : `접수·시험·발표 일정 ${listed.length}개`}
          </p>
          {isPending ? (
            <Loading label="일정">
              <RowBones rows={2} className="mt-1" />
            </Loading>
          ) : listed.length > 0 ? (
            <ul
              aria-labelledby="events-heading"
              className={cn(
                "fade-in mt-1 grid gap-2.5",
                // 연간 목록: 조금 넓으면 카드 두 단, 더 넓으면 한 자격이 한 줄인 표
                annual && "@container pc:block pc:rounded-2xl pc:bg-card",
              )}
            >
              {listed.map((row) => (
                <EventCard
                  key={row.id}
                  row={row}
                  highlighted={activeDay}
                  statusOn={annual ? todayIso : null}
                />
              ))}
            </ul>
          ) : (
            <div
              data-testid="calendar-empty"
              className="mt-1 rounded-2xl bg-card p-5 text-15 text-muted-foreground"
            >
              {isError || data?.failed ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p>일정을 불러오지 못했어요.</p>
                  <Button
                    type="button"
                    variant="outline"
                    pending={isFetching}
                    onClick={() => void refetch()}
                  >
                    다시 시도
                  </Button>
                </div>
              ) : !data?.configured ? (
                <p>일정 서버 연결 후 승인된 일정이 표시돼요.</p>
              ) : (
                <p>
                  {query
                    ? "찾는 자격의 일정이 없어요. 다른 이름으로 찾아보세요."
                    : activeDay
                      ? "이날에는 접수·시험·발표 일정이 없어요."
                      : "이 기간에 공개된 접수·시험·발표 일정이 없어요."}
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

/** 휴대폰의 기본 선택 창을 여는 칸. 한 번 누르면 바로 고를 수 있다. */
function Picker({
  label,
  value,
  onChange,
  plain = false,
  className,
  children,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  /** 제목 옆에 두는 칸. 바탕 없이 글자만 보인다 */
  plain?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn("relative min-w-0", className)}>
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          "w-full min-w-0 appearance-none rounded-xl py-1 text-base font-semibold",
          plain
            ? "min-h-11 bg-transparent pr-5 pl-2 text-primary"
            : "min-h-12 bg-card pr-9 pl-4 text-ellipsis pc:min-h-12.5",
        )}
      >
        {children}
      </select>
      <ChevronDown
        className={cn(
          "pointer-events-none absolute top-1/2 size-4 -translate-y-1/2",
          plain ? "right-0 text-primary" : "right-3 text-faint",
        )}
        aria-hidden="true"
      />
    </label>
  );
}

function MonthGrid({
  year,
  month,
  years,
  today,
  selectedDay,
  marksByDate,
  onSelect,
  onMonth,
  onShift,
}: {
  year: number;
  month: number;
  years: readonly number[];
  today: string;
  selectedDay: string | null;
  marksByDate: ReadonlyMap<string, readonly DayMark[]>;
  onSelect: (date: string | null) => void;
  onMonth: (year: number, month: number) => void;
  onShift: (delta: number) => void;
}) {
  const leading = weekdayOf(year, month, 1);
  const days = daysInMonth(year, month);
  const cells = Math.ceil((leading + days) / 7) * 7;
  const monthTitle = `${year}년 ${month}월`;
  const arrow =
    "press grid size-11 place-items-center rounded-full text-primary disabled:opacity-40";

  return (
    <section
      aria-label={`${monthTitle} 달력`}
      className="@container mx-3 mt-3 overflow-hidden rounded-2xl bg-card pc:row-span-2 pc:m-0 pc:[@media(height>=46rem)]:sticky pc:[@media(height>=46rem)]:top-[calc(var(--topbar)+24px)]"
    >
      <div className="flex items-center justify-between px-1.5 pt-1.5">
        <button
          type="button"
          aria-label="이전 달"
          disabled={year === 2000 && month === 1}
          className={arrow}
          onClick={() => onShift(-1)}
        >
          <ChevronLeft className="size-6" aria-hidden="true" />
        </button>
        {/* 제목을 누르면 휴대폰의 기본 선택 창이 떠서 멀리 있는 달로 바로 간다 */}
        <div className="press relative">
          <select
            aria-label="보는 달 바꾸기"
            value={`${year}-${month}`}
            onChange={(event) => {
              const [y, m] = event.target.value.split("-").map(Number);
              if (y && m) onMonth(y, m);
            }}
            className="peer absolute inset-0 w-full opacity-0"
          >
            {years.map((y) => (
              <optgroup key={y} label={`${y}년`}>
                {MONTHS.map((m) => (
                  <option key={m} value={`${y}-${m}`}>
                    {y}년 {m}월
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <h2
            className="pointer-events-none flex min-h-11 items-center gap-1 rounded-xl px-3 text-lg font-extrabold tabular-nums peer-focus-visible:outline-2 peer-focus-visible:outline-ring"
            aria-live="polite"
          >
            {monthTitle}
            <ChevronDown className="size-4 text-primary" aria-hidden="true" />
          </h2>
        </div>
        <button
          type="button"
          aria-label="다음 달"
          disabled={year === 2100 && month === 12}
          className={arrow}
          onClick={() => onShift(1)}
        >
          <ChevronRight className="size-6" aria-hidden="true" />
        </button>
      </div>

      <div className="month-grid bg-card">
        <div
          className="grid grid-cols-7 px-1.5 text-center text-xs font-semibold text-muted-foreground"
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
        <div className="grid grid-cols-7 gap-0.5 px-1.5 pb-1.5 @xl:gap-0 @xl:px-3 @xl:pb-3">
          {Array.from({ length: cells }, (_, index) => {
            const day = index - leading + 1;
            if (day < 1 || day > days)
              return <span key={index} aria-hidden="true" className="@xl:border-t" />;

            const date = toIso({ year, month, day });
            const marks = marksByDate.get(date) ?? [];
            const markers = CALENDAR_DATES.filter((marker) =>
              marks.some((mark) => mark.marker === marker),
            );
            const named = CELL_ORDER.flatMap((key) =>
              marks.filter((mark) => mark.marker.key === key),
            );
            const selected = selectedDay === date;
            const first = CELL_ORDER.find((key) => markers.some((marker) => marker.key === key));
            return (
              <button
                key={index}
                type="button"
                aria-pressed={selected}
                aria-current={date === today ? "date" : undefined}
                aria-label={`${month}월 ${day}일${date === today ? ", 오늘" : ""}${markers.length ? `, ${markers.map(({ label }) => label).join("·")}` : ""}`}
                onClick={() => onSelect(selected ? null : date)}
                className={cn(
                  "press relative flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-sm font-semibold tabular-nums focus-visible:z-10 pc:min-h-16 @xl:min-h-21 @xl:items-stretch @xl:justify-start @xl:rounded-none @xl:border-t @xl:p-1 @xl:pt-1.5 @xl:text-left",
                  // 빨강은 시험일이 쓰므로 일요일 숫자는 옅은 회색으로 둔다
                  index % 7 === 0 && "text-muted-foreground",
                  index % 7 === 6 && "text-secondary-foreground",
                  markers.find((marker) => marker.key === first)?.cell,
                  // 넓은 달력은 일정마다 색을 입히므로 칸 바탕까지 칠하지 않는다
                  !selected && "@xl:bg-transparent @xl:hover:bg-muted",
                  (selected || date === today) && "@xl:rounded-xl @xl:border-transparent",
                  date === today && "font-extrabold ring-2 ring-primary ring-inset",
                  selected && "bg-primary-fill text-on-fill ring-0",
                )}
              >
                <span className="@xl:px-1">{day}</span>
                <span aria-hidden="true" className="flex h-1.5 items-center gap-0.5 @xl:hidden">
                  {markers.map(({ key, mark, markOn }) => (
                    <span key={key} className={cn(mark, selected && markOn)} />
                  ))}
                </span>
                {named.length ? (
                  <span aria-hidden="true" className="hidden gap-0.5 @xl:grid">
                    {named.slice(0, NAMED_PER_DAY).map(({ marker, row }) => (
                      <span
                        key={marker.key + row.id}
                        className={cn(
                          "flex items-start gap-1 rounded-md px-1 py-0.5 text-xs leading-tight wrap-anywhere",
                          marker.badge,
                        )}
                      >
                        <span className={cn("mt-1 shrink-0", marker.mark)} />
                        {scheduleTitle(row.cert_id)}
                      </span>
                    ))}
                    {named.length > NAMED_PER_DAY ? (
                      <span className={cn("px-1 text-xs", !selected && "text-muted-foreground")}>
                        외 {named.length - NAMED_PER_DAY}건
                      </span>
                    ) : null}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
      <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1 border-t px-2 py-3 text-xs font-semibold text-muted-foreground">
        {CALENDAR_DATES.map(({ key, label, mark }) => (
          <li key={key} className="flex items-center gap-1.5">
            <span className={mark} aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 지금 접수할 수 있는지, 며칠 남았는지. 공고에 날짜가 없으면 null */
function statusBadge(row: ScheduleRow, today: string): { text: string; tone: string } | null {
  const status = registrationStatus(row, today);
  if (status === "open" && row.reg_end) {
    const days = daysUntil(row.reg_end, today);
    return {
      text: days === 0 ? "오늘 접수 마감" : `접수 중 · D-${days}`,
      tone: "bg-accent text-accent-foreground",
    };
  }
  if (status === "upcoming" && row.reg_start) {
    const days = daysUntil(row.reg_start, today);
    return {
      text: days === 1 ? "내일 접수" : `${days}일 뒤 접수`,
      tone: "bg-muted text-muted-foreground",
    };
  }
  if (status === "always") return { text: "상시 접수", tone: "bg-accent text-accent-foreground" };
  if (status === "closed") return { text: "접수 끝", tone: "bg-muted text-muted-foreground" };
  return null;
}

function EventCard({
  row,
  highlighted,
  statusOn,
}: {
  row: ScheduleRow;
  highlighted: string | null;
  /** 연간 목록은 오늘 날짜를 줘서 점수와 접수 상태를 같이 보여 준다. 정렬한 까닭이 카드에 보여야 한다 */
  statusOn: string | null;
}) {
  const application = studyIssuers.find(({ id }) => id === row.cert_id)?.application;
  const link = "press inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary";
  const badge = statusOn ? statusBadge(row, statusOn) : null;
  const cert = statusOn ? getCert(row.cert_id) : undefined;
  const detail = [cert ? `${formatPoints(cert.points)}점` : "", row.round_label].filter(Boolean);
  return (
    <li
      className={cn(
        "rounded-2xl bg-card px-4 pt-4 pb-2",
        statusOn &&
          "pc:rounded-none pc:bg-transparent pc:not-first:border-t @4xl:grid @4xl:grid-cols-[minmax(0,1fr)_7rem_28rem_13rem] @4xl:grid-rows-2 @4xl:items-center @4xl:gap-x-4 @4xl:px-5 @4xl:py-3",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 @4xl:contents">
        <p className="min-w-[8em] flex-1 text-base leading-snug font-bold wrap-anywhere">
          {scheduleTitle(row.cert_id)}
        </p>
        {badge ? (
          <span
            className={cn(
              "shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums @4xl:row-span-2 @4xl:justify-self-start",
              badge.tone,
            )}
          >
            {badge.text}
          </span>
        ) : null}
      </div>
      {detail.length ? (
        <p className="mt-0.5 text-sm text-muted-foreground @4xl:col-start-1 @4xl:row-start-2 @4xl:mt-0 @4xl:self-start">
          {detail.join(" · ")}
        </p>
      ) : null}
      <dl className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8em),1fr))] gap-2 @4xl:col-start-3 @4xl:row-span-2 @4xl:row-start-1 @4xl:mt-0 @4xl:grid-cols-4">
        {CALENDAR_DATES.map(({ key, label, badge, column }) => {
          const date = row[key];
          if (!date) return null;
          const end = key === "exam_start" && row.exam_end ? row.exam_end : date;
          return (
            <div
              key={key}
              className={cn(
                "rounded-xl px-3 py-2 @4xl:bg-transparent @4xl:px-0 @4xl:py-0",
                badge,
                column,
                highlighted &&
                  date <= highlighted &&
                  highlighted <= end &&
                  "ring-2 ring-current ring-inset",
              )}
            >
              <dt className="text-xs font-semibold">{label}</dt>
              <dd className="text-15 font-bold tabular-nums">
                <span className="whitespace-nowrap">{formatKoreanDate(date)}</span>
                {end !== date ? (
                  <>
                    {" ~ "}
                    <span className="whitespace-nowrap">{formatKoreanDate(end)}</span>
                  </>
                ) : null}
              </dd>
            </div>
          );
        })}
      </dl>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 @4xl:col-start-4 @4xl:row-span-2 @4xl:row-start-1 @4xl:mt-0 @4xl:justify-end">
        {application ? (
          <a href={application.url} target="_blank" rel="noopener noreferrer" className={link}>
            {application.label}
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </a>
        ) : null}
        <a
          href={row.source_url}
          target="_blank"
          rel="noopener noreferrer"
          title={sourceHost(row.source_url)}
          className={link}
        >
          공식 출처
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
        <p className="ml-auto text-xs text-muted-foreground @4xl:w-full @4xl:text-right">
          확인 {formatKstDateTime(row.source_checked_at)}
        </p>
      </div>
    </li>
  );
}
