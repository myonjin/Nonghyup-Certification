import { z } from "zod";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { TrainingProgress } from "@/components/TrainingProgress";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Bookmark,
  CalendarDays,
  Check,
  ChevronDown,
  Flag,
  LogIn,
  Plus,
  Star,
  X,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { CredentialDialog, type CredentialDialogState } from "@/components/CredentialDialog";
import { GainBadge } from "@/components/GainBadge";
import { LevelTrack } from "@/components/LevelTrack";
import { NextCertifications } from "@/components/NextCertifications";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSignInGate } from "@/hooks/use-sign-in-gate";
import { useAuth } from "@/lib/auth";
import { FAMILIES, getCert } from "@/lib/catalog";
import { defaultScheduleYear, formatKoreanDate, kstTodayIso, parseIso } from "@/lib/kst";
import {
  isEligible,
  MAX_LEVEL,
  MAX_POINTS,
  computeGain,
  computeStanding,
  formatPoints,
  type Standing,
} from "@/lib/level";
import {
  CALENDAR_CERT_IDS,
  scheduleId,
  approvedScheduleQuery,
  type ScheduleRow,
} from "@/lib/schedule";
import { pageHead } from "@/lib/seo";
import { useCredentials, useProfile, useUserMutations, useWishlist } from "@/lib/user-data";

// Leave the home route's default social preview to the hosting layer.
export const Route = createFileRoute("/")({
  validateSearch: z.object({
    section: z.enum(["certification", "training"]).default("certification").catch("certification"),
  }),
  head: () =>
    pageHead(
      "내 레벨",
      "보유 자격으로 쌓은 승진 점수와 레벨, 다음에 도전할 퀘스트를 한눈에 확인하세요.",
    ),
  component: MyLevelPage,
});

type Registration = {
  row: ScheduleRow;
  state: "open" | "upcoming" | "closing";
  nextDate: string;
  year: number;
  month: number;
};

function compareRegistrations(a: Registration, b: Registration) {
  return (
    Number(b.state === "open") - Number(a.state === "open") || a.nextDate.localeCompare(b.nextDate)
  );
}

function findRegistrations(
  rows: readonly ScheduleRow[],
  questIds: readonly string[],
  today: string,
) {
  const eligibleIds = new Set(questIds.filter((id) => CALENDAR_CERT_IDS.has(id)));
  const next = new Map<string, Registration>();

  for (const row of rows) {
    const matching = [...eligibleIds].filter((id) => scheduleId(id) === scheduleId(row.cert_id));
    if (!matching.length) continue;
    const deadline = row.reg_end ?? row.reg_start;
    if (!deadline || deadline < today) continue;

    const state = row.reg_start ? (row.reg_start > today ? "upcoming" : "open") : "closing";
    const nextDate = state === "upcoming" ? (row.reg_start ?? deadline) : deadline;
    const date = parseIso(nextDate);
    if (!date) continue;

    const candidate: Registration = { row, state, nextDate, year: date.year, month: date.month };
    for (const id of matching) {
      const previous = next.get(id);
      if (!previous || compareRegistrations(candidate, previous) < 0) {
        next.set(id, { ...candidate, row: { ...row, cert_id: id } });
      }
    }
  }

  return next;
}

function registrationLabel({ row, state }: Registration) {
  if (state === "open" && row.reg_end) return `${formatKoreanDate(row.reg_end)} 마감`;
  if (row.reg_start) return `${formatKoreanDate(row.reg_start)} 접수 시작`;
  return `${formatKoreanDate(row.reg_end ?? "")} 마감`;
}

function registrationSearch(registration: Registration) {
  return {
    y: registration.year,
    m: registration.month,
    cert: registration.row.cert_id,
    day: registration.nextDate,
  };
}

function MyLevelPage() {
  const { section } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { user, ready, configured } = useAuth();
  const credentials = useCredentials();
  const wishlist = useWishlist();
  const profile = useProfile();
  const { setWishlisted } = useUserMutations();
  const requireSignIn = useSignInGate();
  const [dialog, setDialog] = useState<CredentialDialogState | null>(null);

  const ownedIds = (credentials.data ?? [])
    .filter((row) => isEligible(row))
    .map((credential) => credential.cert_id);
  const ownedSet = new Set(ownedIds);
  const questIds = (wishlist.data ?? []).filter((id) => getCert(id) && !ownedSet.has(id));
  const standing = computeStanding(ownedIds);
  const target = computeStanding([...ownedIds, ...questIds]).level;
  const authLoading = !ready && configured;
  const credentialsLoading = authLoading || (!!user && credentials.isPending);
  const credentialsError = !!user && credentials.isError && !credentials.data;
  const questsLoading = !!user && wishlist.isPending;
  const questsError = !!user && wishlist.isError && !wishlist.data;
  const schedule = useQuery({
    ...approvedScheduleQuery(defaultScheduleYear()),
    enabled: questIds.some((id) => CALENDAR_CERT_IDS.has(id)),
  });
  const registrations = findRegistrations(schedule.data?.rows ?? [], questIds, kstTodayIso());
  const nextRegistration = [...registrations.values()].sort(compareRegistrations)[0];
  const displayName = profile.data?.display_name;

  return (
    <main>
      <PageHeader
        title="내 레벨"
        {...(displayName ? { description: `${displayName}님의 승진 퀘스트` } : {})}
      />

      <div className="px-4 pb-8 sm:px-5">
        <p className="mb-4 rounded-2xl bg-secondary p-3 text-sm font-semibold text-brand-blue">
          승진 목표 · 자격증 10점 + 통신연수 5과목 통과
        </p>
        <Tabs
          value={section}
          onValueChange={(value) =>
            void navigate({
              search: { section: value as "certification" | "training" },
              replace: true,
              resetScroll: false,
            })
          }
        >
          <TabsList className="mb-4 grid h-12 w-full grid-cols-2">
            <TabsTrigger value="certification">자격증</TabsTrigger>
            <TabsTrigger value="training">통신연수</TabsTrigger>
          </TabsList>
          <TabsContent value="training">
            <TrainingProgress />
          </TabsContent>
          <TabsContent value="certification" className="space-y-6">
            <section
              aria-label="현재 레벨"
              aria-busy={credentialsLoading}
              className="relative isolate overflow-hidden rounded-4xl border border-brand-green/24 bg-linear-to-br from-card via-accent to-brand-green/15 p-5 sm:p-6"
            >
              <div
                className="pointer-events-none absolute -top-24 -right-20 -z-10 size-56 rounded-full border-[32px] border-brand-green/9"
                aria-hidden="true"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-accent-foreground">승진 점수</span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-gold-soft px-3 py-1 text-xs font-bold text-brand-gold-ink">
                  <Star className="size-3.5 fill-brand-gold" aria-hidden="true" />
                  Lv.{MAX_LEVEL} 목표
                </span>
              </div>

              {credentialsLoading ? (
                <div className="mt-3 space-y-4" role="status">
                  <span className="sr-only">승진 점수를 불러오는 중</span>
                  <Skeleton className="h-14 w-28 bg-brand-green/20 motion-reduce:animate-none" />
                  <Skeleton className="h-2.5 w-full rounded-full bg-brand-green/20 motion-reduce:animate-none" />
                </div>
              ) : credentialsError ? (
                <div className="mt-3 space-y-3" role="status">
                  <p className="text-sm text-muted-foreground">승진 점수를 불러오지 못했어요.</p>
                  <Button
                    size="touch"
                    variant="outline"
                    onClick={() => void credentials.refetch()}
                    disabled={credentials.isFetching}
                  >
                    {credentials.isFetching ? "다시 불러오는 중…" : "다시 불러오기"}
                  </Button>
                </div>
              ) : (
                <div className="mt-3">
                  <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
                    <p className="flex items-baseline gap-1.5 leading-none text-brand-green-ink">
                      <span className="text-xl font-bold">Lv.</span>
                      <span
                        data-testid="level-value"
                        className="text-[3.75rem] leading-none font-extrabold tracking-tight tabular-nums"
                      >
                        {standing.level}
                      </span>
                    </p>
                    <p className="pb-1 text-sm font-medium text-muted-foreground">
                      <strong
                        data-testid="points-value"
                        className="text-xl font-extrabold text-foreground tabular-nums"
                      >
                        {formatPoints(standing.points)}
                      </strong>
                      <span> / {MAX_POINTS}점</span>
                    </p>
                  </div>
                  <div className="mt-4">
                    <LevelTrack level={standing.level} preview={target} />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-accent-foreground">
                    {standing.level === MAX_LEVEL
                      ? "목표를 달성했어요!"
                      : `목표까지 ${formatPoints(MAX_POINTS - standing.points)}점 남았어요`}
                  </p>
                  {standing.rawPoints > MAX_POINTS ? (
                    <p className="mt-1 text-sm text-muted-foreground">
                      보유 점수 {formatPoints(standing.rawPoints)}점 중 {MAX_POINTS}점 반영
                    </p>
                  ) : null}
                </div>
              )}

              {ready && !user && configured ? (
                <Button asChild size="touch" className="mt-4 w-full">
                  <Link to="/auth">
                    <LogIn aria-hidden="true" /> 로그인 / 회원가입
                  </Link>
                </Button>
              ) : null}
              {ready && !configured ? (
                <p className="mt-4 text-sm text-muted-foreground">계정 서버에 연결할 수 없어요.</p>
              ) : null}
              {user && !credentialsLoading && !credentialsError && ownedIds.length === 0 ? (
                <Button
                  size="touch"
                  className="mt-4 w-full"
                  onClick={() => setDialog({ mode: "add" })}
                >
                  <Plus aria-hidden="true" /> 보유 자격 등록
                </Button>
              ) : null}
            </section>

            {nextRegistration ? <NextRegistration registration={nextRegistration} /> : null}

            <NextCertifications
              key={user?.id ?? "guest"}
              ownedIds={ownedIds}
              wishlistIds={questIds}
              signedIn={!!user}
              loading={credentialsLoading || questsLoading}
              error={!!user && (credentials.isError || wishlist.isError)}
              saving={setWishlisted.isPending}
              onRetry={() => {
                void credentials.refetch();
                void wishlist.refetch();
              }}
              onAdd={(certId) => {
                if (!requireSignIn()) return;
                setWishlisted.mutate(
                  { certId, on: true },
                  {
                    onSuccess: () => toast.success("다음 도전 자격을 퀘스트에 담았어요."),
                    onError: () => toast.error("퀘스트에 담지 못했어요. 다시 시도해 주세요."),
                  },
                );
              }}
            />

            <section
              aria-labelledby="quest-heading"
              className="rounded-3xl border border-border bg-card p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-x-2">
                <h2 id="quest-heading" className="text-lg font-extrabold tracking-tight">
                  승진 경로
                </h2>
                <Link
                  to="/levels"
                  className="inline-flex min-h-11 items-center gap-1 rounded-lg px-1 text-sm font-bold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                >
                  자격 찾기 <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>

              <ol className="mt-2 ml-2 space-y-4 border-l-2 border-brand-green/20">
                <li className="relative pl-5">
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 -left-2 size-3.5 rounded-full bg-brand-green ring-4 ring-card"
                  />
                  <p className="text-sm font-semibold text-muted-foreground">현재</p>
                  <p className="font-bold">
                    {credentialsLoading || credentialsError
                      ? "내 자격 확인"
                      : `Lv.${standing.level}`}
                  </p>
                </li>
                <li className="relative pl-5">
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 -left-2 size-3.5 rounded-full bg-brand-blue ring-4 ring-card"
                  />
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h3 className="font-bold">내 퀘스트</h3>
                    {target > standing.level && !credentialsLoading && !credentialsError ? (
                      <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold text-secondary-foreground">
                        모두 취득 시 Lv.{target}
                      </span>
                    ) : null}
                  </div>
                  {authLoading || questsLoading || credentialsLoading ? (
                    <div role="status" className="mt-2">
                      <span className="sr-only">퀘스트를 불러오는 중</span>
                      <Skeleton className="h-10 w-full rounded-xl motion-reduce:animate-none" />
                    </div>
                  ) : questsError ? (
                    <div className="mt-1 flex flex-wrap items-center gap-x-2" role="status">
                      <p className="text-sm text-muted-foreground">퀘스트를 불러오지 못했어요.</p>
                      <Button
                        variant="ghost"
                        size="touch"
                        onClick={() => void wishlist.refetch()}
                        disabled={wishlist.isFetching}
                      >
                        다시 시도
                      </Button>
                    </div>
                  ) : questIds.length === 0 ? (
                    <p className="mt-1 flex items-start gap-2 text-sm text-muted-foreground">
                      <Bookmark className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      레벨표에서 준비할 자격을 담아보세요.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {questIds.map((id) => {
                        const cert = getCert(id);
                        if (!cert) return null;
                        const registration = registrations.get(id);
                        const removing =
                          setWishlisted.isPending && setWishlisted.variables.certId === id;
                        return (
                          <li
                            key={id}
                            className="rounded-2xl border border-border bg-background px-3 py-2.5"
                          >
                            <div className="flex items-start justify-between gap-1">
                              <div className="min-w-0">
                                <p className="pt-1 text-[0.9375rem] font-bold break-words">
                                  {cert.name}
                                </p>
                                {credentialsError ? null : (
                                  <GainBadge
                                    gain={computeGain(ownedIds, id)}
                                    className="mt-1.5 text-xs"
                                  />
                                )}
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="touch-icon"
                                className="-mt-1 -mr-1 shrink-0 text-muted-foreground"
                                aria-label={`${cert.name} 퀘스트에서 빼기`}
                                disabled={setWishlisted.isPending}
                                aria-busy={removing}
                                onClick={() =>
                                  setWishlisted.mutate(
                                    { certId: id, on: false },
                                    {
                                      onSuccess: () => toast.success("퀘스트에서 뺐어요."),
                                      onError: () =>
                                        toast.error(
                                          "퀘스트를 변경하지 못했어요. 다시 시도해 주세요.",
                                        ),
                                    },
                                  )
                                }
                              >
                                <X aria-hidden="true" />
                              </Button>
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-border pt-1">
                              {registration ? (
                                <Link
                                  to="/calendar"
                                  search={registrationSearch(registration)}
                                  className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-sm font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
                                  {registrationLabel(registration)}
                                  {registration.row.exam_start && (
                                    <span className="block font-semibold text-red-700 dark:text-red-300">
                                      시험 {formatKoreanDate(registration.row.exam_start)}
                                      {registration.row.exam_end &&
                                        registration.row.exam_end !== registration.row.exam_start &&
                                        " ~ " + formatKoreanDate(registration.row.exam_end)}
                                    </span>
                                  )}
                                </Link>
                              ) : null}
                              <Button
                                variant="ghost"
                                className="ml-auto h-11 px-2 font-bold text-brand-green-ink"
                                onClick={() => setDialog({ mode: "add", certId: id })}
                              >
                                <Check aria-hidden="true" /> 취득 등록
                              </Button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
                <li className="relative pl-5">
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 -left-2 size-3.5 rounded-full bg-brand-gold ring-4 ring-card"
                  />
                  <p className="flex flex-wrap items-center gap-1.5 font-bold">
                    <Flag className="size-4 text-brand-gold-ink" aria-hidden="true" />
                    Lv.{MAX_LEVEL} · 승진 목표
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {standing.level === MAX_LEVEL
                      ? `${MAX_POINTS}점 달성 완료`
                      : `인정 점수 ${MAX_POINTS}점`}
                  </p>
                </li>
              </ol>
            </section>

            {!credentialsLoading && !credentialsError ? (
              <CountedCredentials standing={standing} />
            ) : null}
          </TabsContent>
        </Tabs>
      </div>

      <CredentialDialog state={dialog} ownedIds={ownedIds} onClose={() => setDialog(null)} />
    </main>
  );
}

function NextRegistration({ registration }: { registration: Registration }) {
  const { row, state } = registration;
  const active = state === "open";
  return (
    <section
      aria-labelledby="next-registration-heading"
      className="rounded-3xl border border-brand-blue/16 bg-secondary/70 p-4"
    >
      <h2 id="next-registration-heading" className="text-sm font-bold text-secondary-foreground">
        가장 가까운 접수
      </h2>
      <Link
        to="/calendar"
        search={registrationSearch(registration)}
        className="mt-2 flex items-center gap-3 rounded-xl focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-card text-primary">
          <CalendarDays className="size-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold break-words">
            {getCert(row.cert_id)?.name}
          </span>
          <span className="block text-sm text-muted-foreground">
            {registrationLabel(registration)}
            {registration.row.exam_start && (
              <span className="block font-semibold text-red-700 dark:text-red-300">
                시험 {formatKoreanDate(registration.row.exam_start)}
                {registration.row.exam_end &&
                  registration.row.exam_end !== registration.row.exam_start &&
                  " ~ " + formatKoreanDate(registration.row.exam_end)}
              </span>
            )}
          </span>
        </span>
        {active ? (
          <span className="shrink-0 rounded-full bg-accent px-2 py-1 text-xs font-bold text-accent-foreground">
            접수 중
          </span>
        ) : null}
        <ArrowRight className="size-4 shrink-0 text-primary" aria-hidden="true" />
      </Link>
    </section>
  );
}

function CountedCredentials({ standing }: { standing: Standing }) {
  const count = standing.counted.length + standing.shadowed.length;
  if (!count) return null;
  return (
    <details className="group rounded-3xl border border-border bg-card">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 rounded-3xl px-4 py-3 focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <span className="font-bold">등록한 자격</span>
        <span className="text-sm font-medium text-muted-foreground">{count}개</span>
        <ChevronDown
          className="ml-auto size-4 text-muted-foreground motion-safe:transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <ul className="divide-y divide-border border-t border-border">
        {standing.counted.map((cert) => (
          <li
            key={cert.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-3"
          >
            <span className="text-sm font-semibold break-words">{cert.name}</span>
            <span className="text-sm font-bold text-brand-green-ink tabular-nums">
              +{formatPoints(cert.points)}점
            </span>
          </li>
        ))}
        {standing.shadowed.map((cert) => (
          <li
            key={cert.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-3"
          >
            <span className="min-w-0">
              <span className="block text-sm font-semibold break-words">{cert.name}</span>
              <span className="block text-xs text-muted-foreground">
                {cert.family ? FAMILIES[cert.family] : "같은 계열"} 계통 점수 반영 중
              </span>
            </span>
            <span className="text-xs font-semibold text-muted-foreground">미반영</span>
          </li>
        ))}
      </ul>
      <Link
        to="/me"
        className="flex min-h-11 items-center gap-1.5 rounded-b-3xl border-t border-border px-4 text-sm font-bold text-primary hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        등록한 자격 관리 <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </details>
  );
}
