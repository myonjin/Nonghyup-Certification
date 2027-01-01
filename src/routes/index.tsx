import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, stripSearchParams } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Flag,
  LogIn,
  Plus,
  Star,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { CredentialDialog, type CredentialDialogState } from "@/components/CredentialDialog";
import { GainBadge } from "@/components/GainBadge";
import { LevelTrack } from "@/components/LevelTrack";
import { NextCertifications } from "@/components/NextCertifications";
import { PageHeader } from "@/components/PageHeader";
import { Segmented } from "@/components/Segmented";
import { SignInLink } from "@/components/SignInLink";
import { HOME_GOAL, HomeSkeleton, LevelCardBones, Loading, RowBones } from "@/components/Skeletons";
import { TrainingProgress } from "@/components/TrainingProgress";
import { Button } from "@/components/ui/button";
import { useSignInGate } from "@/hooks/use-sign-in-gate";
import { useAuth } from "@/lib/auth";
import { FAMILIES, getCert } from "@/lib/catalog";
import { friendlyError } from "@/lib/friendly-error";
import { defaultScheduleYear, formatKoreanDate, kstTodayIso, parseIso } from "@/lib/kst";
import {
  MAX_LEVEL,
  MAX_POINTS,
  computeGain,
  computeStanding,
  formatPoints,
  isEligible,
  type Standing,
} from "@/lib/level";
import {
  CALENDAR_CERT_IDS,
  approvedScheduleQuery,
  scheduleId,
  type ScheduleRow,
} from "@/lib/schedule";
import { pageHead } from "@/lib/seo";
import { sharedHtml } from "@/lib/shared-html";
import { useCredentials, useProfile, useUserMutations, useWishlist } from "@/lib/user-data";
import { cn } from "@/lib/utils";

// Leave the home route's default social preview to the hosting layer.
export const Route = createFileRoute("/")({
  validateSearch: z.object({
    section: z.enum(["certification", "training"]).default("certification").catch("certification"),
  }),
  // 기본값은 주소에 적지 않는다. 적으면 처음 열 때마다 서버가 주소를 한 번 더 돌려보낸다.
  search: { middlewares: [stripSearchParams({ section: "certification" })] },
  headers: sharedHtml,
  head: () =>
    pageHead(
      "내 레벨",
      "보유 자격으로 쌓은 승진 점수와 레벨, 다음에 도전할 퀘스트를 한눈에 확인하세요.",
      "승진퀘스트",
    ),
  pendingComponent: HomeSkeleton,
  component: MyLevelPage,
});

const SECTIONS = [
  ["certification", "자격증"],
  ["training", "통신연수"],
] as const;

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
    // 한 번의 TOEIC 시험이 두 점수 구간에 같이 쓰인다 (scheduleId)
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

/** 시험 날짜. 며칠에 걸치면 시작과 끝을 같이 쓴다. 날짜가 없으면 null */
function examLabel({ exam_start: start, exam_end: end }: ScheduleRow): string | null {
  if (!start) return null;
  const until = end && end !== start ? ` ~ ${formatKoreanDate(end)}` : "";
  return `시험 ${formatKoreanDate(start)}${until}`;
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
  const questsLoading = authLoading || (!!user && wishlist.isPending);
  const questsError = !!user && wishlist.isError && !wishlist.data;
  const hasDatedQuest = questIds.some((id) => CALENDAR_CERT_IDS.has(id));
  // 퀘스트를 다 받은 뒤에 일정을 부르면 그만큼 더 기다린다. 로그인했으면 동시에 받는다.
  const schedule = useQuery({ ...approvedScheduleQuery(defaultScheduleYear()), enabled: !!user });
  const scheduleFailed = hasDatedQuest && (schedule.isError || schedule.data?.failed);
  const registrations = findRegistrations(schedule.data?.rows ?? [], questIds, kstTodayIso());
  const nextRegistration = [...registrations.values()].sort(compareRegistrations)[0];
  const displayName = profile.data?.display_name;

  const setWish = (certId: string, on: boolean) => {
    if (!requireSignIn()) return;
    setWishlisted.mutate(
      { certId, on },
      {
        onSuccess: () => toast.success(on ? "내 퀘스트에 담았어요." : "퀘스트에서 뺐어요."),
        onError: (error) =>
          toast.error(friendlyError(error, "퀘스트를 바꾸지 못했어요. 다시 눌러 주세요.")),
      },
    );
  };

  return (
    <main className="pc:grid pc:grid-cols-[minmax(0,1fr)_16rem] pc:items-center">
      <PageHeader title="내 레벨" description={HOME_GOAL} brand />

      <div className="px-4 pc:contents">
        <Segmented
          className="pc:mt-3 pc:mr-4"
          label="승진 목표"
          value={section}
          options={SECTIONS}
          onChange={(value) =>
            void navigate({ search: { section: value }, replace: true, resetScroll: false })
          }
        />

        {section === "training" ? (
          <div className="mt-3 pc:col-span-full pc:mx-4 pc:mt-1">
            <TrainingProgress />
          </div>
        ) : (
          // PC에서는 첫 줄을 점수와 등산로가 공유하고, 둘째 줄부터 경로와 추천을 나란히 둔다.
          <div className="mt-3 flex flex-col gap-3 pc:col-span-full pc:mx-4 pc:mt-1 pc:grid pc:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] pc:grid-rows-[auto_auto_auto_1fr] pc:items-start pc:gap-x-6 pc:gap-y-0">
            <div className="contents pc:col-span-full pc:row-start-1 pc:flex pc:min-h-68 pc:flex-col pc:justify-center pc:gap-4 pc:rounded-3xl pc:bg-accent pc:py-6 pc:pr-[59%] pc:pl-8">
              <section
                aria-label="현재 레벨"
                aria-busy={credentialsLoading}
                className="rounded-2xl bg-linear-to-br from-card via-accent to-brand-green/15 p-5 pc:bg-none pc:p-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-accent-foreground">
                    {displayName ? `${displayName}님의 승진 점수` : "승진 점수"}
                  </h2>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-gold-soft px-3 py-1 text-xs font-bold text-brand-gold-ink">
                    <Star className="size-3.5 fill-brand-gold" aria-hidden="true" />
                    Lv.{MAX_LEVEL} 목표
                  </span>
                </div>

                {credentialsLoading ? (
                  <Loading label="승진 점수">
                    <LevelCardBones />
                  </Loading>
                ) : credentialsError ? (
                  <div className="mt-3 space-y-3" role="status">
                    <p className="text-sm text-muted-foreground">승진 점수를 불러오지 못했어요.</p>
                    <Button
                      size="touch"
                      variant="outline"
                      onClick={() => void credentials.refetch()}
                      pending={credentials.isFetching}
                    >
                      다시 시도
                    </Button>
                  </div>
                ) : (
                  <div className="mt-3 pc:mt-1">
                    <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1 pc:justify-start pc:gap-x-6">
                      <p className="flex items-baseline gap-1.5 leading-none text-brand-green-ink">
                        <span className="text-xl font-bold">Lv.</span>
                        <span
                          data-testid="level-value"
                          className="text-level font-extrabold tracking-tight tabular-nums"
                        >
                          {standing.level}
                        </span>
                      </p>
                      <p className="pb-1 text-sm font-medium text-muted-foreground pc:mb-2 pc:border-l pc:border-brand-green/40 pc:pl-6">
                        <strong
                          data-testid="points-value"
                          className="text-xl font-extrabold text-foreground tabular-nums"
                        >
                          {formatPoints(standing.points)}
                        </strong>
                        <span> / {MAX_POINTS}점</span>
                      </p>
                    </div>
                    <div className="mt-4 pc:[mask-image:repeating-linear-gradient(to_right,currentColor_0_calc(5%_-_3px),transparent_calc(5%_-_3px)_5%)]">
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
                {ready && !configured ? (
                  <p className="mt-4 text-sm text-muted-foreground">
                    계정 서버에 연결할 수 없어요.
                  </p>
                ) : null}
              </section>

              <div className="min-w-0">
                {/* 지금 할 일 하나. 무엇을 보일지는 달라도 자리는 늘 같아서, 데이터가 와도 아래가 밀리지 않는다. */}
                {credentialsLoading ||
                questsLoading ||
                (hasDatedQuest && schedule.isPending && !!user) ? (
                  <Loading label="다음 할 일">
                    <RowBones rows={1} />
                  </Loading>
                ) : !user ? (
                  configured ? (
                    <SignInLink
                      className={cn(
                        NEXT_STEP,
                        "pc:min-h-12 pc:w-fit pc:rounded-xl pc:bg-primary-fill pc:py-1 pc:text-on-fill",
                      )}
                    >
                      <NextStep
                        compactOnPC
                        icon={<LogIn />}
                        title="로그인하고 내 레벨 만들기"
                        detail="가진 자격을 등록하면 점수가 바로 계산돼요"
                      />
                    </SignInLink>
                  ) : null
                ) : !credentialsError && ownedIds.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => setDialog({ mode: "add" })}
                    className={NEXT_STEP}
                  >
                    <NextStep
                      icon={<Plus />}
                      title="보유 자격 등록하기"
                      detail="가진 자격을 넣으면 점수와 레벨이 바로 올라요"
                    />
                  </button>
                ) : questsError ? null : (
                  <>
                    {scheduleFailed && (
                      <div className="hidden pc:flex pc:flex-wrap pc:items-center pc:justify-between pc:gap-2 pc:rounded-2xl pc:bg-card pc:p-4">
                        <p role="status" className="text-sm font-semibold">
                          {schedule.isFetching
                            ? "접수 일정을 다시 확인하고 있어요."
                            : "접수 일정을 불러오지 못했어요."}
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={schedule.isFetching}
                          onClick={() => void schedule.refetch()}
                        >
                          다시 시도
                        </Button>
                      </div>
                    )}
                    <div className={scheduleFailed ? "pc:hidden" : "contents"}>
                      {nextRegistration ? (
                        <Link
                          to="/calendar"
                          search={registrationSearch(nextRegistration)}
                          className={NEXT_STEP}
                        >
                          <NextStep
                            icon={<CalendarDays />}
                            title={
                              getCert(nextRegistration.row.cert_id)?.name ?? "가장 가까운 접수"
                            }
                            detail={`가장 가까운 접수 · ${registrationLabel(nextRegistration)}`}
                            exam={examLabel(nextRegistration.row)}
                            badge={nextRegistration.state === "open" ? "접수 중" : undefined}
                          />
                        </Link>
                      ) : questIds.length === 0 ? (
                        <Link to="/levels" className={NEXT_STEP}>
                          <NextStep
                            icon={<Star />}
                            title="다음에 딸 자격 담기"
                            detail="담아 두면 접수 날짜를 여기서 알려 드려요"
                          />
                        </Link>
                      ) : (
                        <Link to="/calendar" className={NEXT_STEP}>
                          <NextStep
                            icon={<CalendarDays />}
                            title="접수 일정 보기"
                            detail={
                              hasDatedQuest
                                ? "담은 퀘스트에 다가오는 접수가 아직 없어요"
                                : "담은 퀘스트는 달력에 일정이 없어요"
                            }
                          />
                        </Link>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
            <div className="contents pc:col-start-1 pc:row-start-2 pc:row-span-3 pc:mt-6 pc:block pc:space-y-4">
              <section
                aria-labelledby="quest-heading"
                className="pt-3 pc:rounded-3xl pc:bg-card pc:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-x-2 px-1">
                  <h2 id="quest-heading" className="text-lg font-extrabold tracking-tight">
                    승진 경로
                  </h2>
                  <Link
                    to="/levels"
                    className="press inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary"
                  >
                    자격 찾기 <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>

                <div className="@container rounded-2xl bg-card p-5 pc:bg-transparent pc:px-2">
                  <ol className="ml-2 space-y-5 pc:space-y-10">
                    <PathStep tone="bg-brand-green">
                      <p className="text-sm font-semibold text-muted-foreground">현재</p>
                      <p className="font-bold">
                        {credentialsLoading || credentialsError
                          ? "내 자격 확인"
                          : `Lv.${standing.level}`}
                      </p>
                    </PathStep>
                    <PathStep tone="bg-brand-blue">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h3 className="font-bold">내 퀘스트</h3>
                        {target > standing.level && !credentialsLoading && !credentialsError ? (
                          <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-foreground">
                            모두 취득 시 Lv.{target}
                          </span>
                        ) : null}
                      </div>
                      {questsLoading || credentialsLoading ? (
                        <Loading label="퀘스트">
                          <RowBones rows={2} className="-mx-4" />
                        </Loading>
                      ) : questsError ? (
                        <div className="mt-1 flex flex-wrap items-center gap-x-2" role="status">
                          <p className="text-sm text-muted-foreground">
                            퀘스트를 불러오지 못했어요.
                          </p>
                          <Button
                            variant="ghost"
                            className="text-primary"
                            onClick={() => void wishlist.refetch()}
                            pending={wishlist.isFetching}
                          >
                            다시 시도
                          </Button>
                        </div>
                      ) : questIds.length === 0 ? (
                        <p className="mt-1 text-sm text-muted-foreground">
                          준비할 자격을 담으면 여기에 모여요.{" "}
                          <span className="pc:hidden">아래 </span>
                          추천에서 바로 담을 수 있어요.
                        </p>
                      ) : (
                        <ul className="mt-1 divide-y">
                          {questIds.map((id) => (
                            <Quest
                              key={id}
                              certId={id}
                              ownedIds={credentialsError ? null : ownedIds}
                              registration={registrations.get(id)}
                              onRemove={() => setWish(id, false)}
                              onAcquire={() => setDialog({ mode: "add", certId: id })}
                            />
                          ))}
                        </ul>
                      )}
                    </PathStep>
                    <PathStep tone="bg-brand-gold">
                      <p className="flex flex-wrap items-center gap-1.5 font-bold">
                        <Flag className="size-4 text-brand-gold-ink" aria-hidden="true" />
                        Lv.{MAX_LEVEL} · 승진 목표
                      </p>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {standing.level === MAX_LEVEL
                          ? `${MAX_POINTS}점 달성 완료`
                          : `인정 점수 ${MAX_POINTS}점`}
                      </p>
                    </PathStep>
                  </ol>
                </div>
              </section>

              {!credentialsLoading && !credentialsError ? (
                <CountedCredentials standing={standing} />
              ) : null}
            </div>
            <NextCertifications
              className="pc:contents"
              key={user?.id ?? "guest"}
              ownedIds={ownedIds}
              wishlistIds={questIds}
              signedIn={!!user}
              loading={credentialsLoading || questsLoading}
              error={!!user && (credentials.isError || wishlist.isError)}
              onRetry={() => {
                void credentials.refetch();
                void wishlist.refetch();
              }}
              onWish={setWish}
            />
          </div>
        )}
      </div>

      <CredentialDialog state={dialog} ownedIds={ownedIds} onClose={() => setDialog(null)} />
    </main>
  );
}

const NEXT_STEP =
  "press flex min-h-18 w-full items-center gap-3 rounded-2xl bg-card px-4 py-3 text-left [--press:0.985]";

function NextStep({
  compactOnPC = false,
  icon,
  title,
  detail,
  exam,
  badge,
}: {
  compactOnPC?: boolean;
  icon: ReactNode;
  title: string;
  detail: string;
  exam?: string | null;
  badge?: string | undefined;
}) {
  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary [&_svg]:size-5",
          compactOnPC && "pc:size-6 pc:bg-transparent pc:text-inherit",
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base leading-snug font-bold">{title}</span>
        <span
          className={cn("mt-0.5 block text-sm text-muted-foreground", compactOnPC && "pc:sr-only")}
        >
          {detail}
        </span>
        {exam ? <span className="block text-sm font-semibold text-destructive">{exam}</span> : null}
      </span>
      {badge ? (
        <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accent-foreground">
          {badge}
        </span>
      ) : null}
      <ChevronRight
        className={cn("size-5 shrink-0 text-faint", compactOnPC && "pc:hidden")}
        aria-hidden="true"
      />
    </>
  );
}

function PathStep({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    // 점과 점 사이만 선으로 잇는다 (마지막 점 아래로는 긋지 않는다)
    <li className="relative pl-5 not-last:before:absolute not-last:before:top-4 not-last:before:-bottom-6 pc:not-last:before:-bottom-11 not-last:before:-left-px not-last:before:w-0.5 not-last:before:bg-brand-green/25">
      <span
        aria-hidden="true"
        className={cn("absolute top-1.5 -left-[7px] size-3.5 rounded-full ring-4 ring-card", tone)}
      />
      {children}
    </li>
  );
}

function Quest({
  certId,
  ownedIds,
  registration,
  onRemove,
  onAcquire,
}: {
  certId: string;
  /** 보유 자격을 못 불러왔으면 null. 틀린 점수를 보이지 않는다 */
  ownedIds: string[] | null;
  registration: Registration | undefined;
  onRemove: () => void;
  onAcquire: () => void;
}) {
  const cert = getCert(certId);
  if (!cert) return null;
  const exam = registration ? examLabel(registration.row) : null;
  return (
    // 넓은 카드에서는 이름, 접수일, 버튼이 한 줄에 놓인다
    <li className="relative py-2 @lg:flex @lg:items-center @lg:gap-3 @lg:py-3">
      <div className="min-h-11 pr-9 @lg:min-h-0 @lg:flex-1 @lg:pr-0">
        <div className="min-w-0 pt-2.5 @lg:pt-0">
          <p className="text-15 font-bold wrap-anywhere">{cert.name}</p>
          {ownedIds ? (
            <GainBadge gain={computeGain(ownedIds, certId)} className="mt-1 text-xs" />
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 @lg:contents">
        {registration ? (
          <Link
            to="/calendar"
            search={registrationSearch(registration)}
            className="press inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary @lg:w-46 @lg:shrink-0"
          >
            <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
            <span>
              {registrationLabel(registration)}
              {exam ? <span className="block text-destructive">{exam}</span> : null}
            </span>
          </Link>
        ) : null}
        <Button
          variant="ghost"
          className="-mr-3 ml-auto px-3 font-bold text-primary @lg:mx-0"
          onClick={onAcquire}
        >
          <Check aria-hidden="true" /> 취득 등록
        </Button>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="touch-icon"
        className="absolute top-2 -right-3 text-muted-foreground @lg:static @lg:-mr-3"
        aria-label={`${cert.name} 퀘스트에서 빼기`}
        onClick={onRemove}
      >
        <X aria-hidden="true" />
      </Button>
    </li>
  );
}

function CountedCredentials({ standing }: { standing: Standing }) {
  const count = standing.counted.length + standing.shadowed.length;
  if (!count) return null;
  return (
    <details className="group order-last rounded-2xl bg-card">
      <summary className="press-row flex min-h-14 list-none items-center gap-2 rounded-2xl px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="font-bold">등록한 자격</span>
        <span className="text-sm font-medium text-muted-foreground">{count}개</span>
        <ChevronDown
          className="ml-auto size-5 text-faint group-open:rotate-180 motion-safe:transition-transform"
          aria-hidden="true"
        />
      </summary>
      <ul className="divide-y border-t">
        {standing.counted.map((cert) => (
          <li
            key={cert.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-3"
          >
            <span className="text-sm font-semibold wrap-anywhere">{cert.name}</span>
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
              <span className="block text-sm font-semibold wrap-anywhere">{cert.name}</span>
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
        className="press-row flex min-h-12 items-center gap-1.5 rounded-b-2xl border-t px-4 text-sm font-bold text-primary"
      >
        등록한 자격 관리 <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </details>
  );
}
