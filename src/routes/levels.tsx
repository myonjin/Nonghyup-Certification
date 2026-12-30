import { useQuery } from "@tanstack/react-query";
import { availableStudyQuery } from "@/lib/quiz";
import { createFileRoute, Link, stripSearchParams } from "@tanstack/react-router";
import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  Plus,
  RotateCcw,
  Search,
  Star,
  X,
} from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { CredentialDialog, type CredentialDialogState } from "@/components/CredentialDialog";
import { GainBadge } from "@/components/GainBadge";
import { PageHeader } from "@/components/PageHeader";
import { Segmented } from "@/components/Segmented";
import { SignInLink } from "@/components/SignInLink";
import { LEVELS_NOTE, LevelsSkeleton, Loading, RowBones } from "@/components/Skeletons";
import { Button } from "@/components/ui/button";
import { useSignInGate } from "@/hooks/use-sign-in-gate";
import { useAuth } from "@/lib/auth";
import { CATALOG, CATEGORIES, FAMILIES, TIERS, searchCatalog, type Cert } from "@/lib/catalog";
import { describeCert } from "@/lib/cert-guide";
import { friendlyError } from "@/lib/friendly-error";
import { computeGain, formatPoints, isEligible, type Gain } from "@/lib/level";
import { CALENDAR_CERT_IDS } from "@/lib/schedule";
import { pageHead } from "@/lib/seo";
import { sharedHtml } from "@/lib/shared-html";
import { useCredentials, useUserMutations, useWishlist } from "@/lib/user-data";
import { cn } from "@/lib/utils";

const searchSchema = z.object({
  q: z.string().default("").catch(""),
  tier: z.number().default(0).catch(0),
  cat: z.string().default("").catch(""),
  saved: z.boolean().default(false).catch(false),
});
type CatalogSearch = z.output<typeof searchSchema>;
const LEVEL_TABLE_TIERS = [...TIERS].sort((a, b) => a - b);
const TIER_OPTIONS = [0, ...LEVEL_TABLE_TIERS].map(
  (points) => [points, points === 0 ? "전체" : `${formatPoints(points)}점`] as const,
);

export const Route = createFileRoute("/levels")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams({ q: "", tier: 0, cat: "", saved: false })] },
  headers: sharedHtml,
  loader: ({ context }) => {
    if (typeof window !== "undefined") void context.queryClient.prefetchQuery(availableStudyQuery);
  },
  head: () =>
    pageHead(
      "레벨표",
      `승진 점수가 인정되는 자격 ${CATALOG.length}종을 점수별로 찾아보고, 취득하면 오를 레벨을 확인하세요.`,
    ),
  pendingComponent: LevelsSkeleton,
  component: LevelsPage,
});

function CatalogSearchBar({
  search,
  onChange,
}: {
  search: CatalogSearch;
  onChange: (patch: Partial<CatalogSearch>) => void;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [composing, setComposing] = useState<string | null>(null);
  const draft = composing ?? search.q;

  function setQuery(q: string) {
    if (q !== search.q) onChange({ q });
  }

  // 목록을 내리는 동안 검색과 점수만 위에 남긴다. 분야와 담은 자격은 목록과 함께 올라간다(화면을 덜 가린다).
  return (
    <div className="bar-material sticky top-0 z-20 -mt-1 px-4 [--bar:var(--background)] pt-[calc(env(safe-area-inset-top,0px)+4px)] pb-2">
      <div className="relative">
        <label htmlFor={inputId} className="sr-only">
          자격 검색
        </label>
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          autoComplete="off"
          enterKeyHint="search"
          value={draft}
          onCompositionStart={(event) => setComposing(event.currentTarget.value)}
          onCompositionEnd={(event) => {
            setComposing(null);
            setQuery(event.currentTarget.value);
          }}
          onChange={(event) => {
            if (composing === null) setQuery(event.currentTarget.value);
            else setComposing(event.currentTarget.value);
          }}
          onKeyDown={(event) => {
            // 찾기를 누르면 키보드를 내려 결과를 보여 준다
            if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur();
          }}
          placeholder="자격 이름 검색"
          className="min-h-12 w-full rounded-xl bg-card pr-12 pl-11 text-base outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring [&::-webkit-search-cancel-button]:hidden"
        />
        {draft ? (
          <Button
            type="button"
            variant="ghost"
            size="touch-icon"
            aria-label="검색어 지우기"
            className="absolute top-1/2 right-0.5 -translate-y-1/2 text-muted-foreground"
            onClick={() => {
              setComposing(null);
              setQuery("");
              inputRef.current?.focus();
            }}
          >
            <X aria-hidden="true" />
          </Button>
        ) : null}
      </div>
      <Segmented
        className="mt-2"
        label="점수별 보기"
        value={search.tier}
        options={TIER_OPTIONS}
        minWidth="2.9em"
        onChange={(tier) => onChange({ tier })}
      />
    </div>
  );
}

function CertificateRow({
  cert,
  gain,
  wished,
  onWishlist,
  onRegister,
  canStudy,
}: {
  canStudy: boolean;
  cert: Cert;
  gain: Gain;
  wished: boolean;
  onWishlist: () => void;
  onRegister: () => void;
}) {
  const owned = gain.reason === "owned";
  const hasCalendar = CALENDAR_CERT_IDS.has(cert.id);

  return (
    <li className="px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base leading-snug font-bold wrap-anywhere">{cert.name}</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {cert.category}
            {cert.family === "fx"
              ? " · 외환·국제금융 (1·2종 예외)"
              : cert.family
                ? ` · ${FAMILIES[cert.family]} 중 최고 등급만 반영`
                : ""}
          </p>
        </div>
        {owned ? (
          <span
            className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground"
            aria-hidden="true"
          >
            <Check className="size-4" />
          </span>
        ) : (
          <div className="-mt-1.5 -mr-2 flex shrink-0 items-center">
            <Button
              type="button"
              variant="ghost"
              size="touch-icon"
              aria-pressed={wished}
              aria-label={wished ? `${cert.name} 퀘스트에서 빼기` : `${cert.name} 퀘스트에 담기`}
              title={wished ? "퀘스트에서 빼기" : "퀘스트에 담기"}
              className={cn("text-muted-foreground", wished && "text-brand-gold-ink")}
              onClick={onWishlist}
            >
              <Star className={cn(wished && "fill-brand-gold")} aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="touch-icon"
              aria-label={`${cert.name} 취득 등록`}
              title="취득 등록"
              className="text-primary"
              onClick={onRegister}
            >
              <Plus aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>

      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{describeCert(cert)}</p>

      <div className="-mb-1 flex min-h-11 flex-wrap items-center gap-x-4">
        <GainBadge gain={gain} className="mr-auto px-2 py-0.5 text-xs" />
        {canStudy ? (
          <Link
            to="/quiz"
            search={{ cert: cert.id }}
            aria-label={`공부하기 · ${cert.name}`}
            className="press inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary"
          >
            <BookOpen className="size-4" aria-hidden="true" />
            공부하기
          </Link>
        ) : null}
        {hasCalendar ? (
          <Link
            to="/calendar"
            search={{ cert: cert.id, m: 13 }}
            aria-label={`시험 일정 · ${cert.name}`}
            className="press inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary"
          >
            <CalendarDays className="size-4" aria-hidden="true" />
            시험 일정
          </Link>
        ) : null}
      </div>
    </li>
  );
}

function LevelsPage() {
  const available = useQuery(availableStudyQuery);
  const studyIds = new Set(
    (available.data ?? []).filter((s) => s.area === "certification").map((s) => s.cert_id),
  );
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { user, ready } = useAuth();
  const credentials = useCredentials();
  const wishlist = useWishlist();
  const { setWishlisted } = useUserMutations();
  const requireSignIn = useSignInGate();
  const [dialog, setDialog] = useState<CredentialDialogState | null>(null);

  const ownedIds = (credentials.data ?? [])
    .filter((row) => isEligible(row))
    .map((credential) => credential.cert_id);
  const wishIds = new Set(wishlist.data ?? []);
  const category = (CATEGORIES as readonly string[]).includes(search.cat) ? search.cat : "";
  const tier = (TIERS as readonly number[]).includes(search.tier) ? search.tier : 0;
  const filters = { ...search, cat: category, tier };
  const matches = searchCatalog({ q: search.q, tier, category });
  const results = search.saved ? matches.filter((cert) => wishIds.has(cert.id)) : matches;
  const hasFilters = Boolean(search.q || tier || category || search.saved);
  const waitingForWishlist = search.saved && (!ready || Boolean(user && wishlist.isPending));

  function updateFilters(patch: Partial<CatalogSearch>) {
    void navigate({
      to: ".",
      search: (previous) => ({ ...previous, ...patch }),
      replace: true,
      resetScroll: false,
    });
  }

  function resetFilters() {
    updateFilters({ q: "", tier: 0, cat: "", saved: false });
  }

  return (
    <main>
      <PageHeader title="레벨표" description={LEVELS_NOTE} />
      <ScoringRules />
      <CatalogSearchBar search={filters} onChange={updateFilters} />

      <div className="flex gap-2 px-4 pt-1">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">분야</span>
          <select
            value={search.cat}
            onChange={(event) => updateFilters({ cat: event.currentTarget.value })}
            className="min-h-11 w-full appearance-none rounded-xl bg-card py-1 pr-9 pl-4 text-base font-semibold"
          >
            <option value="">모든 분야</option>
            {CATEGORIES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-faint"
            aria-hidden="true"
          />
        </label>
        <Button
          type="button"
          variant="ghost"
          aria-pressed={search.saved}
          className={cn(
            "bg-card font-bold hover:bg-card",
            search.saved && "bg-brand-gold-soft text-brand-gold-ink hover:bg-brand-gold-soft",
          )}
          onClick={() => updateFilters({ saved: !search.saved })}
        >
          <Star aria-hidden="true" className={cn(search.saved && "fill-brand-gold")} />
          담은 자격
        </Button>
      </div>

      <div className="mx-5 flex min-h-13 items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground" aria-live="polite" data-testid="result-count">
          {waitingForWishlist ? (
            "담은 자격을 불러오는 중"
          ) : (
            <>
              <strong className="font-bold text-foreground">{results.length}개</strong> / 전체{" "}
              {CATALOG.length}개
            </>
          )}
        </p>
        {hasFilters ? (
          <Button
            type="button"
            variant="ghost"
            className="-mr-3 shrink-0 px-3 text-primary"
            onClick={resetFilters}
          >
            <RotateCcw aria-hidden="true" />
            필터 초기화
          </Button>
        ) : null}
      </div>

      <div className="px-4">
        {waitingForWishlist ? (
          <Loading label="담은 자격">
            <RowBones rows={3} />
          </Loading>
        ) : search.saved && !user ? (
          <EmptyNote text="로그인하면 퀘스트에 담은 자격을 볼 수 있어요.">
            <SignInLink className="press inline-flex min-h-11 items-center font-bold text-primary">
              로그인
            </SignInLink>
          </EmptyNote>
        ) : search.saved && wishlist.isError ? (
          <EmptyNote text="담은 자격을 불러오지 못했어요.">
            <TextAction onClick={() => void wishlist.refetch()}>다시 시도</TextAction>
          </EmptyNote>
        ) : results.length === 0 ? (
          <EmptyNote
            text={
              search.saved && wishIds.size === 0
                ? "아직 퀘스트에 담은 자격이 없어요. 자격 옆의 별을 누르면 담겨요."
                : "조건에 맞는 자격이 없어요."
            }
          >
            <TextAction onClick={resetFilters}>전체 자격 보기</TextAction>
          </EmptyNote>
        ) : (
          <div className="space-y-5">
            {LEVEL_TABLE_TIERS.map((points) => {
              const rows = results.filter((cert) => cert.points === points);
              if (rows.length === 0) return null;
              return (
                <section key={points} aria-labelledby={`tier-${points}`}>
                  <div className="mb-2 flex items-baseline justify-between gap-2 px-1">
                    <h2
                      id={`tier-${points}`}
                      className="text-lg font-extrabold tracking-tight text-brand-green-ink"
                    >
                      {formatPoints(points)}점
                    </h2>
                    <span className="text-xs font-semibold text-muted-foreground">
                      {rows.length}개
                    </span>
                  </div>
                  <ul className="divide-y rounded-2xl bg-card">
                    {rows.map((cert) => {
                      const wished = wishIds.has(cert.id);
                      return (
                        <CertificateRow
                          key={cert.id}
                          cert={cert}
                          canStudy={studyIds.has(cert.id)}
                          gain={computeGain(ownedIds, cert.id)}
                          wished={wished}
                          onWishlist={() => {
                            if (!requireSignIn()) return;
                            setWishlisted.mutate(
                              { certId: cert.id, on: !wished },
                              {
                                onSuccess: () =>
                                  toast.success(
                                    wished ? "퀘스트에서 뺐어요." : "내 퀘스트에 담았어요.",
                                  ),
                                onError: (error) =>
                                  toast.error(
                                    friendlyError(
                                      error,
                                      "퀘스트를 바꾸지 못했어요. 다시 눌러 주세요.",
                                    ),
                                  ),
                              },
                            );
                          }}
                          onRegister={() => {
                            if (requireSignIn()) setDialog({ mode: "add", certId: cert.id });
                          }}
                        />
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </div>

      <CredentialDialog state={dialog} ownedIds={ownedIds} onClose={() => setDialog(null)} />
    </main>
  );
}

function ScoringRules() {
  return (
    <details className="group mx-4 mb-3 rounded-2xl bg-card">
      <summary className="press-row flex min-h-12 list-none items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-15 font-bold [&::-webkit-details-marker]:hidden">
        직원 자격가점 계산 기준 · 최대 10점
        <ChevronDown
          className="size-5 shrink-0 text-faint group-open:rotate-180 motion-safe:transition-transform"
          aria-hidden="true"
        />
      </summary>
      <div className="space-y-2.5 border-t px-4 py-4 text-sm leading-relaxed text-muted-foreground">
        <p>
          제공된 제29조와 별지 제15호 정리본 기준의 예상치입니다. 최신 사내 규정은 인사 담당자에게
          확인하세요. 같은 계통은 동점도 하나만 반영합니다.
        </p>
        <p>
          금융연수원 외환전문역 1·2종은 합산합니다. 같은 계통 1점 자격과 함께 보유하면 계통 전체를
          1점으로 계산합니다. 어학은 합격 후 3년 이내만 등록하세요.
        </p>
        <p>
          국가기술자격은 중직무분야별 최고 등급만 인정합니다. 정보기술·안전관리 기사 외의 미분류
          등급은 한 분야로 계산하므로 다른 분야나 건축사와 함께 보유하면 별도 확인하세요. 기타
          어학시험은 사내 환산표가 필요합니다.
        </p>
      </div>
    </details>
  );
}

function EmptyNote({ text, children }: { text: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl bg-card px-5 py-4">
      <p className="text-15 text-muted-foreground">{text}</p>
      {children}
    </div>
  );
}

function TextAction({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="press inline-flex min-h-11 items-center font-bold text-primary"
    >
      {children}
    </button>
  );
}
