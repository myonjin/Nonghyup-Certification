import { describeCert } from "@/lib/cert-guide";
import { useQuery } from "@tanstack/react-query";
import { availableStudyQuery } from "@/lib/quiz";
import { createFileRoute, Link } from "@tanstack/react-router";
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
import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { CredentialDialog, type CredentialDialogState } from "@/components/CredentialDialog";
import { GainBadge } from "@/components/GainBadge";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useSignInGate } from "@/hooks/use-sign-in-gate";
import { useAuth } from "@/lib/auth";
import { CATALOG, CATEGORIES, FAMILIES, TIERS, searchCatalog, type Cert } from "@/lib/catalog";
import { isEligible, computeGain, formatPoints, type Gain } from "@/lib/level";
import { CALENDAR_CERT_IDS } from "@/lib/schedule";
import { pageHead } from "@/lib/seo";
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

export const Route = createFileRoute("/levels")({
  validateSearch: searchSchema,
  head: () =>
    pageHead(
      "레벨표",
      `승진 점수가 인정되는 자격 ${CATALOG.length}종을 점수별로 찾아보고, 취득하면 오를 레벨을 확인하세요.`,
    ),
  component: LevelsPage,
});

function CatalogFilters({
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

  return (
    <div className="sticky top-0 z-20 border-b border-border/80 bg-background/95 px-4 pt-1 pb-3 backdrop-blur-sm sm:px-5">
      <div className="relative">
        <label htmlFor={inputId} className="sr-only">
          자격 검색
        </label>
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-brand-blue"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          autoComplete="off"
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
          placeholder="자격 이름 검색"
          className="h-12 w-full rounded-2xl border border-brand-blue/15 bg-secondary/45 pr-12 pl-11 text-base outline-hidden placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"
        />
        {draft ? (
          <Button
            type="button"
            variant="ghost"
            size="touch-icon"
            aria-label="검색어 지우기"
            className="absolute top-0.5 right-0.5 text-muted-foreground"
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

      <div
        className="mt-2 grid grid-cols-6 gap-1 rounded-2xl bg-muted p-1"
        role="group"
        aria-label="점수별 보기"
      >
        {[0, ...LEVEL_TABLE_TIERS].map((points) => (
          <button
            key={points}
            type="button"
            aria-pressed={search.tier === points}
            className={cn(
              "min-h-11 rounded-xl px-0.5 text-xs font-bold tabular-nums transition-colors outline-hidden hover:bg-background focus-visible:ring-2 focus-visible:ring-ring sm:text-sm",
              search.tier === points
                ? "bg-background text-brand-blue shadow-xs"
                : "text-muted-foreground",
            )}
            onClick={() => onChange({ tier: points })}
          >
            {points === 0 ? "전체" : `${formatPoints(points)}점`}
          </button>
        ))}
      </div>

      <div className="mt-2 flex gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">분야</span>
          <select
            value={search.cat}
            onChange={(event) => onChange({ cat: event.currentTarget.value })}
            className="min-h-11 w-full appearance-none rounded-xl border border-border bg-background py-1 pr-8 pl-3 text-base font-semibold outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">모든 분야</option>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
        </label>
        <Button
          type="button"
          variant="outline"
          aria-pressed={search.saved}
          className={cn(
            "h-11 rounded-xl px-2.5 shadow-none sm:px-3",
            search.saved &&
              "border-brand-gold/60 bg-brand-gold-soft text-brand-gold-ink hover:bg-brand-gold-soft hover:text-brand-gold-ink",
          )}
          onClick={() => onChange({ saved: !search.saved })}
        >
          <Star aria-hidden="true" className={cn(search.saved && "fill-brand-gold")} />
          담은 자격
        </Button>
      </div>
    </div>
  );
}

function CertificateRow({
  cert,
  gain,
  wished,
  saving,
  onWishlist,
  onRegister,
  canStudy,
}: {
  canStudy: boolean;
  cert: Cert;
  gain: Gain;
  wished: boolean;
  saving: boolean;
  onWishlist: () => void;
  onRegister: () => void;
}) {
  const owned = gain.reason === "owned";
  const hasCalendar = CALENDAR_CERT_IDS.has(cert.id);

  return (
    <li className="px-3.5 py-3 sm:px-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base leading-snug font-bold wrap-anywhere">{cert.name}</h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {cert.category}
            {cert.family === "fx"
              ? " · 외환·국제금융 (1·2종 예외)"
              : cert.family
                ? ` · ${FAMILIES[cert.family]} 중 최고 등급만 반영`
                : ""}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{describeCert(cert)}</p>
        </div>
        {owned ? (
          <span
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground"
            aria-hidden="true"
          >
            <Check className="size-4" />
          </span>
        ) : (
          <div className="-mt-1 flex shrink-0 items-center">
            <Button
              type="button"
              variant="ghost"
              size="touch-icon"
              disabled={saving}
              aria-pressed={wished}
              aria-label={wished ? `${cert.name} 퀘스트에서 빼기` : `${cert.name} 퀘스트에 담기`}
              title={wished ? "퀘스트에서 빼기" : "퀘스트에 담기"}
              className={cn(
                "text-muted-foreground",
                wished && "bg-brand-gold-soft text-brand-gold-ink hover:bg-brand-gold-soft",
              )}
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
              className="text-brand-blue hover:bg-secondary hover:text-brand-blue"
              onClick={onRegister}
            >
              <Plus aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>

      <div className="mt-1 flex min-w-0 flex-wrap items-center justify-between gap-x-2">
        <GainBadge gain={gain} className="px-2 py-0.5 text-xs wrap-anywhere" />
        {canStudy ? (
          <Link
            to="/quiz"
            search={{ cert: cert.id }}
            aria-label={`${cert.name} 공부하기`}
            className="flex min-h-11 items-center gap-1.5 rounded-lg px-1.5 text-xs font-bold text-brand-green-ink focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BookOpen className="size-4" aria-hidden="true" />
            공부하기
          </Link>
        ) : null}
        {hasCalendar ? (
          <Link
            to="/calendar"
            search={{ cert: cert.id, m: 13 }}
            aria-label={`${cert.name} 시험 일정`}
            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-1.5 text-xs font-bold text-brand-blue hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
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
      <PageHeader title="레벨표" description="10점이 Lv.100 · 0.5점마다 5레벨" />
      <details className="mx-4 mb-3 rounded-xl border bg-card p-3 text-sm leading-relaxed sm:mx-5">
        <summary className="cursor-pointer font-bold">직원 자격가점 계산 기준 · 최대 10점</summary>
        <p className="mt-2">
          제공된 제29조와 별지 제15호 정리본 기준의 예상치입니다. 최신 사내 규정은 인사 담당자에게
          확인하세요. 같은 계통은 동점도 하나만 반영합니다.
        </p>
        <p className="mt-2">
          금융연수원 외환전문역 1·2종은 합산합니다. 같은 계통 1점 자격과 함께 보유하면 계통 전체를
          1점으로 계산합니다. 어학은 합격 후 3년 이내만 등록하세요.
        </p>
        <p className="mt-2">
          국가기술자격은 중직무분야별 최고 등급만 인정합니다. 정보기술·안전관리 기사 외의 미분류
          등급은 한 분야로 계산하므로 다른 분야나 건축사와 함께 보유하면 별도 확인하세요. 기타
          어학시험은 사내 환산표가 필요합니다.
        </p>
      </details>
      <CatalogFilters search={filters} onChange={updateFilters} />

      <div className="mx-4 flex min-h-13 items-center justify-between gap-2 sm:mx-5">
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
            className="h-11 shrink-0 px-2 text-brand-blue"
            onClick={resetFilters}
          >
            <RotateCcw aria-hidden="true" />
            필터 초기화
          </Button>
        ) : null}
      </div>

      {waitingForWishlist ? null : search.saved && !user ? (
        <div className="mx-4 rounded-2xl border border-brand-gold/40 bg-brand-gold-soft p-4 text-brand-gold-ink sm:mx-5">
          <p className="text-sm font-semibold">로그인하면 퀘스트에 담은 자격을 볼 수 있어요.</p>
          <Button asChild variant="ghost" className="mt-1 min-h-11 px-0 text-brand-blue">
            <Link to="/auth">로그인</Link>
          </Button>
        </div>
      ) : search.saved && wishlist.isError ? (
        <div className="mx-4 rounded-2xl border border-border p-4 sm:mx-5">
          <p className="text-sm text-muted-foreground">담은 자격을 불러오지 못했어요.</p>
          <Button
            type="button"
            variant="ghost"
            className="mt-1 min-h-11 px-0 text-brand-blue"
            onClick={() => void wishlist.refetch()}
          >
            다시 시도
          </Button>
        </div>
      ) : results.length === 0 ? (
        <div className="mx-4 rounded-2xl border border-dashed border-border p-4 sm:mx-5">
          <p className="text-sm text-muted-foreground">
            {search.saved && wishIds.size === 0
              ? "아직 퀘스트에 담은 자격이 없어요."
              : "조건에 맞는 자격이 없어요."}
          </p>
          <Button
            type="button"
            variant="ghost"
            className="mt-1 min-h-11 px-0 text-brand-blue"
            onClick={resetFilters}
          >
            전체 자격 보기
          </Button>
        </div>
      ) : (
        <div className="space-y-5 px-4 pb-8 sm:px-5">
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
                <ul className="divide-y divide-border/70 rounded-2xl border border-border bg-card shadow-xs">
                  {rows.map((cert) => {
                    const wished = wishIds.has(cert.id);
                    return (
                      <CertificateRow
                        key={cert.id}
                        cert={cert}
                        canStudy={studyIds.has(cert.id)}
                        gain={computeGain(ownedIds, cert.id)}
                        wished={wished}
                        saving={
                          setWishlisted.isPending && setWishlisted.variables?.certId === cert.id
                        }
                        onWishlist={() => {
                          if (!requireSignIn()) return;
                          setWishlisted.mutate(
                            { certId: cert.id, on: !wished },
                            {
                              onSuccess: () =>
                                toast.success(
                                  wished ? "퀘스트에서 뺐습니다." : "퀘스트에 담았습니다.",
                                ),
                              onError: (error) =>
                                toast.error(`변경하지 못했습니다. ${error.message}`),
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

      <CredentialDialog state={dialog} ownedIds={ownedIds} onClose={() => setDialog(null)} />
    </main>
  );
}
