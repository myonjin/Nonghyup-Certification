import { createFileRoute } from "@tanstack/react-router";
import { Check, Plus, Search, Star } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { CredentialDialog, type CredentialDialogState } from "@/components/CredentialDialog";
import { GainBadge } from "@/components/GainBadge";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useSignInGate } from "@/hooks/use-sign-in-gate";
import { CATALOG, CATEGORIES, FAMILIES, TIERS, searchCatalog } from "@/lib/catalog";
import { LEVELS_PER_POINT, computeGain, formatPoints } from "@/lib/level";
import { pageHead } from "@/lib/seo";
import { useCredentials, useUserMutations, useWishlist } from "@/lib/user-data";
import { cn } from "@/lib/utils";

const searchSchema = z.object({
  q: z.string().default("").catch(""),
  tier: z.number().default(0).catch(0),
  cat: z.string().default("").catch(""),
});

export const Route = createFileRoute("/levels")({
  validateSearch: searchSchema,
  head: () => pageHead("레벨표", "승진 점수가 인정되는 자격 66종을 점수별로 찾아보고, 취득하면 오를 레벨을 확인하세요."),
  component: LevelsPage,
});

function LevelsPage() {
  const { q, tier, cat } = Route.useSearch();
  const navigate = Route.useNavigate();
  const credentials = useCredentials();
  const wishlist = useWishlist();
  const { setWishlisted } = useUserMutations();
  const requireSignIn = useSignInGate();
  const [dialog, setDialog] = useState<CredentialDialogState | null>(null);

  const ownedIds = (credentials.data ?? []).map((c) => c.cert_id);
  const wishIds = wishlist.data ?? [];
  const category = (CATEGORIES as readonly string[]).includes(cat) ? cat : "";
  const activeTier = (TIERS as readonly number[]).includes(tier) ? tier : 0;
  const results = searchCatalog({ q, tier: activeTier, category });

  const chip = (active: boolean) =>
    cn(
      "h-10 shrink-0 rounded-full border px-4 text-base font-semibold outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
      active ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background text-foreground",
    );

  return (
    <main>
      <PageHeader title="레벨표" description="10점이 Lv 100, 0.5점마다 5레벨" />

      <div className="sticky top-0 z-20 border-b border-border bg-background px-5 pt-1 pb-3">
        <label className="relative block">
          <span className="sr-only">자격 검색</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={q}
            onChange={(e) => void navigate({ to: ".", search: (prev) => ({ ...prev, q: e.target.value }), replace: true })}
            placeholder="자격 이름 검색 (예: 토익, SQL)"
            className="h-12 w-full rounded-xl border border-input bg-background pr-3 pl-11 text-base outline-hidden placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="점수별 보기">
          <button
            type="button"
            aria-pressed={activeTier === 0}
            className={chip(activeTier === 0)}
            onClick={() => void navigate({ to: ".", search: (prev) => ({ ...prev, tier: 0 }), replace: true })}
          >
            전체
          </button>
          {TIERS.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={activeTier === t}
              className={chip(activeTier === t)}
              onClick={() => void navigate({ to: ".", search: (prev) => ({ ...prev, tier: t }), replace: true })}
            >
              {formatPoints(t)}점
            </button>
          ))}
        </div>
        <label className="mt-2 block">
          <span className="sr-only">분야</span>
          <select
            value={category}
            onChange={(e) => void navigate({ to: ".", search: (prev) => ({ ...prev, cat: e.target.value }), replace: true })}
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">모든 분야</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="px-5 pt-4 text-base text-muted-foreground" aria-live="polite" data-testid="result-count">
        전체 {CATALOG.length}개 중 <strong className="text-foreground">{results.length}개</strong>
      </p>

      {results.length === 0 ? (
        <p className="mx-5 mt-3 rounded-2xl border border-dashed border-border p-5 text-base text-muted-foreground">
          조건에 맞는 자격이 없습니다. 검색어나 필터를 바꿔 보세요.
        </p>
      ) : null}

      <div className="pb-8">
        {TIERS.map((t) => {
          const rows = results.filter((c) => c.points === t);
          if (rows.length === 0) return null;
          return (
            <section key={t} aria-labelledby={`tier-${t}`} className="mt-5">
              <h2 id={`tier-${t}`} className="flex items-baseline gap-2 bg-muted px-5 py-2.5">
                <span className="text-xl font-extrabold">{formatPoints(t)}점</span>
                <span className="text-base font-semibold text-brand-green-ink">Lv +{t * LEVELS_PER_POINT}</span>
                <span className="ml-auto text-sm text-muted-foreground">{rows.length}개</span>
              </h2>
              <ul className="divide-y divide-border">
                {rows.map((cert) => {
                  const owned = ownedIds.includes(cert.id);
                  const wished = wishIds.includes(cert.id);
                  return (
                    <li key={cert.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-5 py-4">
                      <div className="min-w-0">
                        <p className="text-[1.0625rem] leading-snug font-semibold">{cert.name}</p>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                          {cert.category}
                          {cert.family ? ` · ${FAMILIES[cert.family]} 중 최고 등급만 반영` : ""}
                        </p>
                        <GainBadge gain={computeGain(ownedIds, cert.id)} className="mt-2" />
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {owned ? (
                          <span className="flex size-11 items-center justify-center rounded-full bg-accent text-accent-foreground">
                            <Check className="size-5" aria-label="취득 완료" />
                          </span>
                        ) : (
                          <>
                            <Button
                              variant="ghost"
                              size="touch-icon"
                              aria-pressed={wished}
                              aria-label={wished ? `${cert.name} 퀘스트에서 빼기` : `${cert.name} 퀘스트에 담기`}
                              onClick={() => {
                                if (!requireSignIn()) return;
                                setWishlisted.mutate(
                                  { certId: cert.id, on: !wished },
                                  {
                                    onSuccess: () => toast.success(wished ? "퀘스트에서 뺐습니다." : "퀘스트에 담았습니다."),
                                    onError: (e) => toast.error(`변경하지 못했습니다. ${e.message}`),
                                  },
                                );
                              }}
                            >
                              <Star
                                className={cn("text-muted-foreground", wished && "fill-brand-gold text-brand-gold-ink")}
                                aria-hidden="true"
                              />
                            </Button>
                            <Button
                              variant="outline"
                              size="touch-icon"
                              aria-label={`${cert.name} 취득 등록`}
                              onClick={() => {
                                if (requireSignIn()) setDialog({ mode: "add", certId: cert.id });
                              }}
                            >
                              <Plus aria-hidden="true" />
                            </Button>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      <CredentialDialog state={dialog} ownedIds={ownedIds} onClose={() => setDialog(null)} />
    </main>
  );
}
