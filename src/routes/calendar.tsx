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
import { Segmented } from "@/components/Segmented";
import { Bone, CALENDAR_NOTE, CalendarSkeleton, Loading, RowBones } from "@/components/Skeletons";
import { Button } from "@/components/ui/button";
import { getCert } from "@/lib/catalog";
import {
  daysInMonth,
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

export const Route = createFileRoute("/calendar")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams({ y: 0, m: 0, cert: "" })] },
  loaderDeps: ({ search }) => ({ year: resolveMonth(search.y, search.m).year }),
  loader: ({ context, deps }) => {
    if (typeof window !== "undefined") {
      void context.queryClient.prefetchQuery(approvedScheduleQuery(deps.year));
    }
  },
  head: () =>
    pageHead("일정 달력", "자격별 원서접수 시작일과 마감일을 공식 출처와 함께 확인하세요."),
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
// 색만으로 구별하지 않게 모양도 다르게 한다: 시작은 동그라미, 마감은 마름모
const REGISTRATION_DATES = [
  {
    key: "reg_start",
    label: "접수 시작",
    mark: "rounded-full bg-brand-green",
    badge: "bg-accent text-accent-foreground",
  },
  {
    key: "reg_end",
    label: "접수 마감",
    mark: "rotate-45 rounded-[1px] bg-brand-gold-ink",
    badge: "bg-brand-gold-soft text-brand-gold-ink",
  },
] as const;
type RegistrationDate = (typeof REGISTRATION_DATES)[number];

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
  const registrationRows = certId ? rows.filter((row) => row.cert_id === certId) : rows;
  const period = annual ? `${year}-` : monthPrefix;
  const markersByDate = new Map<string, Set<RegistrationDate>>();
  let nextDeadline: { row: ScheduleRow; date: string } | undefined;

  const listed = registrationRows
    .flatMap((row) => {
      for (const marker of REGISTRATION_DATES) {
        const date = row[marker.key];
        if (!date?.startsWith(monthPrefix)) continue;
        const markers = markersByDate.get(date) ?? new Set<RegistrationDate>();
        markers.add(marker);
        markersByDate.set(date, markers);
      }

      const deadline = row.reg_end;
      if (
        deadline?.startsWith(`${year}-`) &&
        deadline >= todayIso &&
        (!nextDeadline || deadline < nextDeadline.date)
      ) {
        nextDeadline = { row, date: deadline };
      }

      const date = REGISTRATION_DATES.map(({ key }) => row[key]).find(
        (value) => value && (activeDay ? value === activeDay : value.startsWith(period)),
      );
      return date ? [{ row, date }] : [];
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  // 달을 넘기거나 날짜를 고를 때마다 기록을 쌓지 않는다. 쌓으면 뒤로 가기가 지난 달을 하나씩 되짚는다.
  const go = (y: number, m: number, day?: string | null) => {
    void navigate({
      to: ".",
      search: (prev) => ({ ...prev, y, m, day: day ?? undefined }),
      replace: true,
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
      <PageHeader title="일정 달력" description={CALENDAR_NOTE} />
      <div className="grid gap-2 px-4">
        <Segmented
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
        <div className="flex gap-2">
          <Picker
            label="자격"
            value={certId}
            onChange={(cert) =>
              void navigate({
                to: ".",
                search: (prev) => ({ ...prev, cert, day: undefined }),
                replace: true,
                resetScroll: false,
              })
            }
            className="flex-1"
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
      </div>

      {!annual ? (
        <MonthGrid
          year={year}
          month={month}
          years={years}
          today={todayIso}
          selectedDay={activeDay}
          markersByDate={markersByDate}
          onSelect={(day) => go(year, month, day)}
          onMonth={go}
          onShift={shift}
        />
      ) : null}

      {isPending ? (
        <Bone className="mx-4 mt-3 h-16 rounded-2xl" />
      ) : nextDeadline && deadlineDate && daysToDeadline !== null ? (
        <div className="mx-4 mt-3">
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
                {getCert(nextDeadline.row.cert_id)?.name ?? nextDeadline.row.cert_id}
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-card px-2.5 py-1 text-xs font-bold tabular-nums">
              {daysToDeadline === 0 ? "오늘" : `D-${daysToDeadline}`}
            </span>
            <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <section className="mt-5 px-4" aria-labelledby="events-heading">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-2 px-1">
          <h2 id="events-heading" className="text-lg font-extrabold tracking-tight">
            {annual ? `${year}년 연간` : activeDay ? formatKoreanDate(activeDay) : `${month}월`}{" "}
            접수 일정
          </h2>
          {activeDay ? (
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
          {isPending ? "접수 일정을 불러오는 중…" : `${listed.length}개 접수 일정`}
        </p>
        {isPending ? (
          <Loading label="접수 일정">
            <RowBones rows={2} className="mt-1" />
          </Loading>
        ) : listed.length > 0 ? (
          <ul className="fade-in mt-1 grid gap-2.5">
            {listed.map(({ row }) => (
              <EventCard key={row.id} row={row} highlighted={activeDay} />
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
                {activeDay
                  ? "이날에는 접수 시작·마감 일정이 없어요."
                  : "이 기간에 공개된 접수 일정이 없어요."}
              </p>
            )}
          </div>
        )}
      </section>
    </main>
  );
}

/** 휴대폰의 기본 선택 창을 여는 칸. 한 번 누르면 바로 고를 수 있다. */
function Picker({
  label,
  value,
  onChange,
  className,
  children,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn("relative min-w-0", className)}>
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-12 w-full min-w-0 appearance-none rounded-xl bg-card py-1 pr-9 pl-4 text-base font-semibold"
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-faint"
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
  markersByDate,
  onSelect,
  onMonth,
  onShift,
}: {
  year: number;
  month: number;
  years: readonly number[];
  today: string;
  selectedDay: string | null;
  markersByDate: ReadonlyMap<string, ReadonlySet<RegistrationDate>>;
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
      className="mx-3 mt-3 overflow-hidden rounded-2xl bg-card"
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
        <div className="grid grid-cols-7 gap-y-0.5 px-1.5 pb-1.5">
          {Array.from({ length: cells }, (_, index) => {
            const day = index - leading + 1;
            if (day < 1 || day > days) return <span key={index} aria-hidden="true" />;

            const date = toIso({ year, month, day });
            const markers = REGISTRATION_DATES.filter((marker) =>
              markersByDate.get(date)?.has(marker),
            );
            const selected = selectedDay === date;
            const closing = markers.some(({ key }) => key === "reg_end");
            return (
              <button
                key={index}
                type="button"
                aria-pressed={selected}
                aria-current={date === today ? "date" : undefined}
                aria-label={`${month}월 ${day}일${date === today ? ", 오늘" : ""}${markers.length ? `, ${markers.map(({ label }) => label).join("·")}` : ""}`}
                onClick={() => onSelect(selected ? null : date)}
                className={cn(
                  "press relative flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-sm font-semibold tabular-nums focus-visible:z-10",
                  index % 7 === 0 && "text-destructive",
                  index % 7 === 6 && "text-secondary-foreground",
                  markers.length > 0 && (closing ? "bg-brand-gold-soft" : "bg-accent"),
                  date === today && "font-extrabold ring-2 ring-primary ring-inset",
                  selected && "bg-primary-fill text-on-fill ring-0",
                )}
              >
                {day}
                <span aria-hidden="true" className="flex h-1.5 items-center gap-1">
                  {markers.map(({ key, mark }) => (
                    <span key={key} className={cn("size-1.5", mark, selected && "bg-on-fill")} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1 border-t px-2 py-3 text-xs font-semibold text-muted-foreground">
        {REGISTRATION_DATES.map(({ key, label, mark }) => (
          <li key={key} className="flex items-center gap-2">
            <span className={cn("size-2", mark)} aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}

function EventCard({ row, highlighted }: { row: ScheduleRow; highlighted: string | null }) {
  const cert = getCert(row.cert_id);
  const application = studyIssuers.find(({ id }) => id === row.cert_id)?.application;
  const link = "press inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary";
  return (
    <li className="rounded-2xl bg-card px-4 pt-4 pb-2">
      <p className="text-base leading-snug font-bold wrap-anywhere">{cert?.name ?? row.cert_id}</p>
      {row.round_label ? (
        <p className="mt-0.5 text-sm text-muted-foreground">{row.round_label}</p>
      ) : null}
      <dl className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8em),1fr))] gap-2">
        {REGISTRATION_DATES.map(({ key, label, badge }) => {
          const date = row[key];
          if (!date) return null;
          return (
            <div
              key={key}
              className={cn(
                "rounded-xl px-3 py-2",
                badge,
                highlighted === date && "ring-2 ring-current ring-inset",
              )}
            >
              <dt className="text-xs font-semibold">{label}</dt>
              <dd className="text-15 font-bold tabular-nums">{formatKoreanDate(date)}</dd>
            </div>
          );
        })}
      </dl>
      <div className="mt-1 flex flex-wrap items-center gap-x-4">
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
        <p className="ml-auto text-xs text-muted-foreground">
          확인 {formatKstDateTime(row.source_checked_at)}
        </p>
      </div>
    </li>
  );
}
