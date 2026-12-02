import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { CATALOG, TIERS, getCert } from "@/lib/catalog";
import { daysInMonth, defaultScheduleYear, formatKoreanDate, formatKstDateTime, kstToday, toIso, weekdayOf } from "@/lib/kst";
import { formatPoints } from "@/lib/level";
import { approvedScheduleQuery, type ScheduleRow } from "@/lib/schedule";
import { pageHead } from "@/lib/seo";
import { cn } from "@/lib/utils";

const searchSchema = z.object({
  y: z.number().int().default(0).catch(0),
  m: z.number().int().default(0).catch(0),
  cert: z.string().default("").catch(""),
});

// 0 (or anything out of range) means "the current month in Seoul".
function resolveMonth(y: number, m: number): { year: number; month: number } {
  const today = kstToday();
  const year = y >= 2000 && y <= 2100 ? y : defaultScheduleYear(today);
  const month = m >= 1 && m <= 12 ? m : year === today.year ? today.month : 1;
  return { year, month };
}

export const Route = createFileRoute("/calendar")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ y: search.y, m: search.m }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(approvedScheduleQuery(resolveMonth(deps.y, deps.m).year)),
  head: () => pageHead("일정 달력", "자격별 원서접수 시작일과 마감일을 공식 출처와 함께 확인하세요."),
  component: CalendarPage,
  errorComponent: CalendarError,
  notFoundComponent: () => <p className="p-5 text-base">일정을 찾을 수 없습니다.</p>,
});

function CalendarError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <main className="p-5">
      <h1 className="text-xl font-bold">일정을 불러오지 못했습니다</h1>
      <p className="mt-2 text-base text-muted-foreground">잠시 후 다시 시도해 주세요.</p>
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
    </main>
  );
}

const CALENDAR_CERTS = CATALOG.filter((cert) => cert.category !== "어학");
const REGISTRATION_DATES = [
  { key: "reg_start", label: "접수 시작", color: "bg-brand-green" },
  { key: "reg_end", label: "접수 마감", color: "bg-brand-gold" },
] as const;

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

const selectClass =
  "h-12 w-full rounded-xl border border-input bg-background px-3 text-base outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

function sourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "출처";
  }
}

function CalendarPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { year, month } = resolveMonth(search.y, search.m);
  const certId = CALENDAR_CERTS.some((cert) => cert.id === search.cert) ? search.cert : "";
  const { data } = useSuspenseQuery(approvedScheduleQuery(year));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const today = kstToday();
  const todayIso = toIso(today);
  const monthPrefix = `${year}-${String(month).padStart(2, "0")}`;
  const annual = search.m === 13;
  const activeDay = !annual && selectedDay?.startsWith(monthPrefix) ? selectedDay : null;
  const registrationRows = data.rows.filter((row) =>
    getCert(row.cert_id)?.category !== "어학" && (!certId || row.cert_id === certId),
  );
  const period = annual ? `${year}-` : monthPrefix;
  const listed = registrationRows
    .flatMap((row) => {
      const matchingDates = REGISTRATION_DATES.map(({ key }) => row[key])
        .filter((date): date is string => Boolean(date && (activeDay ? date === activeDay : date.startsWith(period))));
      return matchingDates[0] ? [{ row, date: matchingDates[0] }] : [];
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const go = (y: number, m: number) => {
    setSelectedDay(null);
    void navigate({ to: ".", search: (prev) => ({ ...prev, y, m }) });
  };
  const shift = (delta: number) => {
    const index = year * 12 + (month - 1) + delta;
    go(Math.floor(index / 12), (index % 12) + 1);
  };
  const years = [...new Set([today.year - 1, today.year, today.year + 1, year])].sort();

  const leading = weekdayOf(year, month, 1);
  const days = Array.from({ length: daysInMonth(year, month) }, (_, i) => i + 1);

  return (
    <main>
      <PageHeader title="일정 달력" description="원서접수 시작일과 마감일" />
      <div className="mx-5 mb-4 grid grid-cols-2 gap-1 rounded-2xl bg-brand-blue/8 p-1" role="group" aria-label="일정 보기 방식">
        <Button
          variant="ghost"
          aria-pressed={!annual}
          onClick={() => go(year, month)}
          className={cn("h-11 rounded-xl", !annual && "bg-background font-bold text-primary shadow-xs")}
        >
          월간 달력
        </Button>
        <Button
          variant="ghost"
          aria-pressed={annual}
          onClick={() => go(year, 13)}
          className={cn("h-11 rounded-xl", annual && "bg-background font-bold text-primary shadow-xs")}
        >
          연간 목록
        </Button>
      </div>

      <div className="grid gap-3 px-5">
        <label className="grid gap-1 text-sm font-semibold text-muted-foreground">
          자격
          <select
            value={certId}
            onChange={(e) => void navigate({ to: ".", search: (prev) => ({ ...prev, cert: e.target.value }) })}
            className={cn(selectClass, "text-foreground")}
          >
            <option value="">전체 자격</option>
            {TIERS.map((tier) => (
              <optgroup key={tier} label={`${formatPoints(tier)}점`}>
                {CALENDAR_CERTS.filter((c) => c.points === tier).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <div className={cn("grid gap-3", !annual && "grid-cols-2")}>
          <label className="grid gap-1 text-sm font-semibold text-muted-foreground">
            연도
            <select value={year} onChange={(e) => go(Number(e.target.value), annual ? 13 : month)} className={cn(selectClass, "text-foreground")}>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}년
                </option>
              ))}
            </select>
          </label>
          {!annual ? <label className="grid gap-1 text-sm font-semibold text-muted-foreground">
            월
            <select value={month} onChange={(e) => go(year, Number(e.target.value))} className={cn(selectClass, "text-foreground")}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  {m}월
                </option>
              ))}
            </select>
          </label> : null}
        </div>
      </div>

      {!annual && <section aria-label={`${year}년 ${month}월 달력`} className="mx-4 mt-4 overflow-hidden rounded-3xl border border-brand-blue/20 bg-background shadow-sm sm:mx-5">
        <div className="flex items-center justify-between bg-brand-blue px-2 py-2 text-white">
          <Button variant="ghost" size="touch-icon" aria-label="이전 달" className="hover:bg-white/20 hover:text-white focus-visible:ring-white" onClick={() => shift(-1)}>
            <ChevronLeft aria-hidden="true" />
          </Button>
          <h2 className="text-xl font-bold tabular-nums" aria-live="polite">
            {year}년 {month}월
          </h2>
          <Button variant="ghost" size="touch-icon" aria-label="다음 달" className="hover:bg-white/20 hover:text-white focus-visible:ring-white" onClick={() => shift(1)}>
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
        <div className="grid grid-cols-7 border-b border-brand-blue/15 bg-brand-blue/5 text-center text-xs font-semibold text-muted-foreground" aria-hidden="true">
          {WEEKDAYS.map((d, index) => (
            <span key={d} className={cn("py-2", index === 0 && "text-destructive", index === 6 && "text-secondary-foreground")}>
              {d}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {Array.from({ length: leading }, (_, i) => (
            <span key={`blank-${i}`} className="border-r border-b border-border/70 bg-muted/40" />
          ))}
          {days.map((day) => {
            const iso = toIso({ year, month, day });
            const markers = REGISTRATION_DATES.filter(({ key }) => registrationRows.some((row) => row[key] === iso));
            const selected = activeDay === iso;
            const weekday = (leading + day - 1) % 7;
            return (
              <button
                key={day}
                type="button"
                aria-pressed={selected}
                aria-current={iso === todayIso ? "date" : undefined}
                aria-label={`${month}월 ${day}일${markers.length ? `, ${markers.map(({ label }) => label).join(" ")} 일정 있음` : ""}`}
                onClick={() => setSelectedDay(selected ? null : iso)}
                className={cn(
                  "relative flex h-12 min-w-0 flex-col items-center justify-center gap-1 border-r border-b border-border/70 text-sm font-semibold tabular-nums outline-hidden transition-colors nth-[7n]:border-r-0 hover:bg-muted focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                  weekday === 0 && "text-destructive",
                  weekday === 6 && "text-secondary-foreground",
                  markers.some(({ key }) => key === "reg_start") && "bg-brand-green/15",
                  markers.some(({ key }) => key === "reg_end") && "bg-brand-gold/25",
                  iso === todayIso && "font-extrabold text-primary ring-1 ring-primary ring-inset",
                  selected && "bg-brand-blue text-white ring-0 hover:bg-brand-blue",
                )}
              >
                {day}
                <span className="flex h-1.5 gap-0.5">
                  {markers.map(({ key, color }) => (
                    <span key={key} className={cn("size-1.5 rounded-full", color, selected && "ring-1 ring-background")} />
                  ))}
                </span>
              </button>
            );
          })}
          {Array.from({ length: (7 - (leading + days.length) % 7) % 7 }, (_, i) => (
            <span key={i} className="border-r border-b border-border/70 bg-muted/40" />
          ))}
        </div>
        <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 px-2 py-3 text-xs font-medium text-muted-foreground">
          {REGISTRATION_DATES.map(({ key, label, color }) => (
            <li key={key} className="flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1">
              <span className={cn("size-2.5 rounded-full", color)} aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      </section>}

      <section className="mt-6 px-5 pb-8" aria-labelledby="events-heading">
        <div className="flex items-center justify-between gap-3">
          <h2 id="events-heading" className="text-xl font-bold">
            {annual ? `${year}년 연간` : activeDay ? formatKoreanDate(activeDay) : `${month}월`} 접수 일정
          </h2>
          {activeDay ? (
            <Button variant="ghost" className="h-10 text-base text-primary" onClick={() => setSelectedDay(null)}>
              이번 달 전체
            </Button>
          ) : null}
        </div>
        {listed.length === 0 ? (
          <p data-testid="calendar-empty" className="mt-3 rounded-2xl border border-dashed border-border p-5 text-base text-muted-foreground">
            {!data.configured
              ? "일정 서버가 아직 연결되지 않았습니다. 공식 출처에서 확인하고 승인한 일정이 등록되면 이곳에 표시됩니다."
              : data.failed
                ? "일정을 불러오지 못했습니다. 잠시 후 다시 확인해 주세요."
                : `${year}년 선택한 기간에 공개된 일정이 없습니다. 관리자가 승인한 일정이 여기에 표시됩니다.`}
          </p>
        ) : (
          <ul className="mt-3 grid gap-3">
            {listed.map(({ row }) => (
              <EventCard key={row.id} row={row} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function EventCard({ row }: { row: ScheduleRow }) {
  const cert = getCert(row.cert_id);
  return (
    <li className="rounded-2xl border border-brand-blue/15 bg-card p-4 shadow-xs">
      <dl className="grid gap-1 text-sm">
        {REGISTRATION_DATES.map(({ key, label, color }) => {
          const date = row[key];
          return date && (
            <div key={key} className="flex items-center gap-2">
              <span aria-hidden="true" className={cn("size-2 rounded-full", color)} />
              <dt className="font-semibold text-muted-foreground">{label}</dt>
              <dd className="font-bold tabular-nums">{formatKoreanDate(date)}</dd>
            </div>
          );
        })}
      </dl>
      <p className="mt-2 text-[1.0625rem] leading-snug font-semibold">{cert?.name ?? row.cert_id}</p>
      {row.round_label ? <p className="text-base text-muted-foreground">{row.round_label}</p> : null}
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        <a
          href={row.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-2"
        >
          출처 {sourceHost(row.source_url)}
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
        <span>확인 {formatKstDateTime(row.source_checked_at)}</span>
      </p>
    </li>
  );
}
