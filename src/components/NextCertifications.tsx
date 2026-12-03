import { Link } from "@tanstack/react-router";
import { ArrowUpRight, BookmarkPlus, CalendarDays, ChevronDown, Sparkles } from "lucide-react";
import { useState } from "react";
import { GainBadge } from "./GainBadge";
import { Button } from "./ui/button";
import { Skeleton } from "./ui/skeleton";
import { MAX_POINTS, computeStanding, formatPoints } from "@/lib/level";
import {
  DIFFICULTY_LABELS,
  RECOMMENDATION_REVIEWED_ON,
  UNRANKED_CERTIFICATIONS,
  recommendCertifications,
  type CertRecommendation,
} from "@/lib/recommendations";
import { CALENDAR_CERT_IDS } from "@/lib/schedule";
import { cn } from "@/lib/utils";

type Props = {
  ownedIds: readonly string[];
  wishlistIds: readonly string[];
  signedIn: boolean;
  loading: boolean;
  error: boolean;
  saving: boolean;
  onRetry: () => void;
  onAdd: (certId: string) => void;
};

function RecommendationCard({
  item,
  index,
  saving,
  onAdd,
}: {
  item: CertRecommendation;
  index: number;
  saving: boolean;
  onAdd: Props["onAdd"];
}) {
  const { cert, profile, gain } = item;
  return (
    <li
      className={cn(
        "rounded-2xl border p-3.5",
        index === 0 ? "border-brand-green/25 bg-accent/40" : "border-border bg-background",
      )}
    >
      <div className="flex items-start gap-2.5">
        <span
          className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-card text-sm font-extrabold text-brand-green-ink"
          aria-label={`추천 ${index + 1}순위`}
        >
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold">
            <span className="text-brand-green-ink">{DIFFICULTY_LABELS[profile.difficulty]}</span>
            <span className="text-muted-foreground">인정 {formatPoints(cert.points)}점</span>
          </div>
          <h3 className="mt-1 text-base leading-snug font-bold wrap-anywhere">{cert.name}</h3>
        </div>
      </div>
      <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">{profile.reason}</p>
      {profile.condition ? (
        <p className="mt-2 rounded-xl bg-brand-gold-soft p-2.5 text-xs leading-relaxed text-brand-gold-ink">
          <strong>조건 확인 필요</strong> · {profile.condition}
        </p>
      ) : null}
      <GainBadge gain={gain} className="mt-2.5 text-xs wrap-anywhere" />
      <div className="mt-2 flex flex-wrap items-center gap-x-2 border-t border-border/70 pt-1">
        <a
          href={profile.source.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-1 rounded-lg text-xs font-semibold text-muted-foreground underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`${cert.name} ${profile.source.label} (새 창)`}
        >
          시험 안내 <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </a>
        {CALENDAR_CERT_IDS.has(cert.id) ? (
          <Link
            to="/calendar"
            search={{ cert: cert.id, m: 13 }}
            className="inline-flex min-h-11 items-center gap-1 rounded-lg text-xs font-semibold text-primary focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`${cert.name} 접수 일정`}
          >
            <CalendarDays className="size-3.5" aria-hidden="true" /> 접수 일정
          </Link>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          className="ml-auto min-h-11 px-2 text-sm font-bold text-brand-green-ink"
          disabled={saving}
          onClick={() => onAdd(cert.id)}
          aria-label={`${cert.name} 퀘스트에 담기`}
        >
          <BookmarkPlus aria-hidden="true" /> 담기
        </Button>
      </div>
    </li>
  );
}

export function NextCertifications({
  ownedIds,
  wishlistIds,
  signedIn,
  loading,
  error,
  saving,
  onRetry,
  onAdd,
}: Props) {
  const [tier, setTier] = useState<0 | 0.5 | 1>(0);
  const [includeConditional, setIncludeConditional] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const recommendations = recommendCertifications(ownedIds, {
    tier,
    includeConditional,
    wishlistIds,
  });
  const visible = expanded ? recommendations : recommendations.slice(0, 3);
  const reachedGoal = computeStanding(ownedIds).points >= MAX_POINTS;
  const unranked = UNRANKED_CERTIFICATIONS.filter(({ cert }) => !tier || cert.points === tier);

  return (
    <section
      aria-labelledby="next-cert-heading"
      aria-busy={loading}
      className="rounded-3xl border border-brand-green/20 bg-card p-4 sm:p-5"
    >
      <div className="flex items-center gap-2">
        <Sparkles className="size-5 shrink-0 text-brand-green-ink" aria-hidden="true" />
        <h2 id="next-cert-heading" className="text-lg font-extrabold tracking-tight">
          다음에 따면 좋은 자격증
        </h2>
      </div>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        0.5·1점 자격을 준비 부담이 낮은 순서로 살펴보세요.
      </p>

      {loading ? (
        <div role="status" className="mt-4 space-y-2">
          <span className="sr-only">보유 자격에 맞는 추천을 불러오는 중</span>
          <Skeleton className="h-32 rounded-2xl motion-reduce:animate-none" />
        </div>
      ) : error ? (
        <div role="status" className="mt-4">
          <p className="text-sm text-muted-foreground">
            보유 자격과 퀘스트를 확인하지 못해 추천을 잠시 멈췄어요.
          </p>
          <Button type="button" variant="outline" size="touch" className="mt-3" onClick={onRetry}>
            다시 불러오기
          </Button>
        </div>
      ) : reachedGoal ? (
        <p className="mt-4 rounded-2xl bg-accent p-4 text-sm font-semibold text-accent-foreground">
          Lv.100 달성! 승진 점수를 위한 추가 취득은 필요하지 않아요.
        </p>
      ) : (
        <>
          {!signedIn ? (
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              지금은 기본 추천이에요. 로그인하고 보유 자격을 등록하면 이미 취득한 자격과 추가 점수가
              없는 자격을 제외해요.
            </p>
          ) : null}
          <div
            className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-muted p-1"
            role="group"
            aria-label="추천 자격 점수"
          >
            {([0, 0.5, 1] as const).map((points) => (
              <button
                type="button"
                key={points}
                aria-pressed={tier === points}
                className={cn(
                  "min-h-11 rounded-lg px-2 text-sm font-bold focus-visible:ring-2 focus-visible:ring-ring",
                  tier === points
                    ? "bg-card text-brand-green-ink shadow-xs"
                    : "text-muted-foreground",
                )}
                onClick={() => {
                  setTier(points);
                  setExpanded(false);
                }}
              >
                {points === 0 ? "전체" : `${points}점`}
              </button>
            ))}
          </div>
          <label className="my-2 flex min-h-11 cursor-pointer items-center gap-2 text-xs leading-relaxed text-muted-foreground">
            <input
              type="checkbox"
              checked={includeConditional}
              onChange={(event) => {
                setIncludeConditional(event.target.checked);
                setExpanded(false);
              }}
              className="size-4 shrink-0 accent-primary focus-visible:ring-2 focus-visible:ring-ring"
            />
            교육·응시 조건이 있는 자격도 보기
          </label>
          <p className="mb-3 text-xs text-muted-foreground" aria-live="polite">
            {signedIn ? "내 보유 자격·퀘스트 반영" : "기본 추천"} · {recommendations.length}개 ·
            쉬운 순 추정
          </p>
          {visible.length ? (
            <ol className="space-y-3" aria-label="다음 자격증 추천 목록">
              {visible.map((item, index) => (
                <RecommendationCard
                  key={item.cert.id}
                  item={item}
                  index={index}
                  saving={saving}
                  onAdd={onAdd}
                />
              ))}
            </ol>
          ) : (
            <p className="rounded-2xl bg-muted p-4 text-sm leading-relaxed text-muted-foreground">
              이 조건에서 새로 추천할 자격이 없어요. 점수 필터를 바꾸거나 이미 담은 퀘스트를 확인해
              보세요.
            </p>
          )}
          {recommendations.length > 3 ? (
            <Button
              type="button"
              variant="ghost"
              className="mt-2 min-h-11 w-full text-primary"
              aria-expanded={expanded}
              onClick={() => setExpanded((value) => !value)}
            >
              {expanded ? "추천 3개만 보기" : `전체 추천 순서 보기 (${recommendations.length}개)`}
              <ChevronDown
                className={cn("motion-safe:transition-transform", expanded && "rotate-180")}
                aria-hidden="true"
              />
            </Button>
          ) : null}
        </>
      )}

      <details className="group mt-3 border-t border-border pt-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-lg text-xs font-semibold text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          추천 기준과 순위 보류 자격{" "}
          <ChevronDown className="ml-auto size-4 group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-3 pb-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            금융 업무 경험은 있지만 IT·회계 자격 공부는 처음인 직장인을 기준으로 한 추천 초안이에요.
            시험 범위·실기·선행 학습 부담을 비교한 추정이며 공식 난이도나 합격률 순위는 아니에요.
            개인의 경험에 따라 순서가 달라질 수 있어요.
          </p>
          <p>
            보유·퀘스트 등록 자격과 추가 점수가 없는 자격은 추천에서 빠져요. 같은 계열은 최고
            등급만, 목표 10점까지 실제로 오르는 점수를 표시해요. 어학·전문직·기사 자격은 추천
            대상에서 제외했어요.
          </p>
          <p>
            교육·응시 조건을 포함해도 응시 가능 여부가 확인된 것은 아니에요. 각 카드의 시험 안내에서
            본인 조건을 확인해 주세요. 자료 검토: {RECOMMENDATION_REVIEWED_ON}. 2027년 변경 공고가
            나오면 다시 확인해야 해요.
          </p>
          <p>
            DataQ 원문 접근이 제한되어 일부 데이터 자격은 대학·자격정보 안내를 보조자료로
            사용했어요. 세부 시행 조건은{" "}
            <a
              href="https://www.dataq.or.kr/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary underline underline-offset-4"
            >
              데이터자격검정(새 창)
            </a>
            에서 확인해요.
          </p>
          <p className="font-bold text-foreground">순위를 보류한 자격 {unranked.length}개</p>
          <ul className="space-y-2">
            {unranked.map(({ cert, reason }) => (
              <li key={cert.id}>
                <span className="font-semibold text-foreground">
                  {cert.name} · {formatPoints(cert.points)}점
                </span>
                <p>{reason}</p>
              </li>
            ))}
          </ul>
        </div>
      </details>
    </section>
  );
}
