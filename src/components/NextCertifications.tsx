import { Link } from "@tanstack/react-router";
import { ArrowUpRight, CalendarDays, ChevronDown, Star } from "lucide-react";
import { useState } from "react";
import { GainBadge } from "./GainBadge";
import { GeniePlan } from "./GeniePlan";
import { Segmented } from "./Segmented";
import { Loading, RowBones } from "./Skeletons";
import { Button } from "./ui/button";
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
  onRetry: () => void;
  /** 퀘스트에 담거나(true) 뺀다(false) */
  onWish: (certId: string, on: boolean) => void;
  className?: string;
};

const TIER_OPTIONS = [
  [0, "전체"],
  [0.5, "0.5점"],
  [1, "1점"],
] as const;

function RecommendationCard({
  item,
  index,
  onAdd,
}: {
  item: CertRecommendation;
  index: number;
  onAdd: () => void;
}) {
  const { cert, profile, gain } = item;
  return (
    <li className="py-4 pc:grid pc:grid-cols-[minmax(0,1fr)_auto_auto] pc:items-center pc:gap-x-3 pc:py-3">
      <div className="flex items-start gap-3">
        <span
          className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-accent text-sm font-extrabold text-accent-foreground"
          aria-label={`추천 ${index + 1}순위`}
        >
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-base leading-snug font-bold wrap-anywhere">{cert.name}</h3>
          <p className="mt-0.5 text-xs font-semibold text-muted-foreground">
            {DIFFICULTY_LABELS[profile.difficulty]} · 인정 {formatPoints(cert.points)}점
          </p>
        </div>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground pc:col-span-full pc:row-start-2 pc:mt-1 pc:pl-10">
        {profile.reason}
      </p>
      {profile.condition ? (
        <p className="mt-2 rounded-xl pc:col-span-full pc:row-start-3 bg-brand-gold-soft p-3 text-xs leading-relaxed text-brand-gold-ink">
          <strong>조건 확인 필요</strong> · {profile.condition}
        </p>
      ) : null}
      <GainBadge
        gain={gain}
        className="mt-2.5 text-xs pc:col-start-2 pc:row-start-1 pc:mt-0 pc:max-w-32"
      />
      <div className="mt-1 flex flex-wrap items-center gap-x-4 pc:col-start-3 pc:row-start-1 pc:mt-0 pc:gap-x-3 pc:max-lg:col-span-full pc:max-lg:row-start-4 pc:max-lg:pl-10">
        <a
          href={profile.source.url}
          target="_blank"
          rel="noopener noreferrer"
          className="press inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary"
          aria-label={`시험 안내 · ${cert.name} ${profile.source.label} (새 창)`}
        >
          시험 안내 <ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
        {CALENDAR_CERT_IDS.has(cert.id) ? (
          <Link
            to="/calendar"
            search={{ cert: cert.id, m: 13 }}
            className="press inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary"
            aria-label={`시험 일정 · ${cert.name}`}
          >
            <CalendarDays className="size-4" aria-hidden="true" /> 시험 일정
          </Link>
        ) : null}
        <Button
          type="button"
          variant="secondary"
          className="ml-auto font-bold"
          onClick={onAdd}
          aria-label={`담기 · ${cert.name} 퀘스트에 담기`}
        >
          <Star aria-hidden="true" /> 담기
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
  onRetry,
  onWish,
  className,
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
      className={cn("pt-3", className)}
    >
      <div className="px-1 pb-2 pc:col-start-2 pc:row-start-3 pc:mt-6 pc:rounded-t-3xl pc:bg-card pc:px-6 pc:pt-5">
        <h2 id="next-cert-heading" className="text-lg font-extrabold tracking-tight">
          다음에 따면 좋은 자격증
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          0.5·1점 자격을 준비 부담이 낮은 순서로 골랐어요.
        </p>
      </div>
      <GeniePlan
        ownedIds={ownedIds}
        wishlistIds={wishlistIds}
        loading={loading}
        error={error}
        onRetry={onRetry}
        onWish={onWish}
      />
      <div className="rounded-2xl bg-card px-5 pt-5 pb-2 pc:col-start-2 pc:row-start-4 pc:rounded-t-none pc:rounded-b-3xl pc:px-6 pc:pt-2">
        {loading ? (
          <Loading label="보유 자격에 맞는 추천">
            <RowBones rows={3} className="-mx-4 -mt-3" />
          </Loading>
        ) : error ? (
          <div role="status" className="pb-3">
            <p className="text-sm text-muted-foreground">
              보유 자격과 퀘스트를 확인하지 못해 추천을 잠시 멈췄어요.
            </p>
            <Button type="button" variant="outline" className="mt-3" onClick={onRetry}>
              다시 시도
            </Button>
          </div>
        ) : reachedGoal ? (
          <p className="mb-3 rounded-xl bg-accent p-4 text-sm font-semibold text-accent-foreground">
            Lv.100 달성! 승진 점수를 위한 추가 취득은 필요하지 않아요.
          </p>
        ) : (
          <>
            <div className="pc:flex pc:flex-wrap pc:items-center pc:justify-between pc:gap-2 pc:pb-2">
              <Segmented
                className="pc:w-60"
                label="추천 자격 점수"
                value={tier}
                options={TIER_OPTIONS}
                onChange={(points) => {
                  setTier(points);
                  setExpanded(false);
                }}
              />
              <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={includeConditional}
                  onChange={(event) => {
                    setIncludeConditional(event.target.checked);
                    setExpanded(false);
                  }}
                  className="size-5 shrink-0 accent-primary-fill"
                />
                교육·응시 조건이 있는 자격도 보기
              </label>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground" aria-live="polite">
              {signedIn
                ? `내 보유 자격과 퀘스트를 뺀 ${recommendations.length}개`
                : `기본 추천 ${recommendations.length}개 · 로그인하면 이미 가진 자격을 빼고 추천해요`}
            </p>
            {visible.length ? (
              <ol className="divide-y" aria-label="다음 자격증 추천 목록">
                {visible.map((item, index) => (
                  <RecommendationCard
                    key={item.cert.id}
                    item={item}
                    index={index}
                    onAdd={() => onWish(item.cert.id, true)}
                  />
                ))}
              </ol>
            ) : (
              <p className="my-3 rounded-xl bg-muted p-4 text-sm leading-relaxed text-muted-foreground">
                이 조건에서 새로 추천할 자격이 없어요. 점수를 바꾸거나 이미 담은 퀘스트를 확인해
                보세요.
              </p>
            )}
            {recommendations.length > 3 ? (
              <Button
                type="button"
                variant="ghost"
                className="w-full font-bold text-primary"
                aria-expanded={expanded}
                onClick={() => setExpanded((value) => !value)}
              >
                {expanded ? "3개만 보기" : `추천 ${recommendations.length}개 모두 보기`}
                <ChevronDown
                  className={cn("motion-safe:transition-transform", expanded && "rotate-180")}
                  aria-hidden="true"
                />
              </Button>
            ) : null}
          </>
        )}

        <details className="group mt-1 border-t">
          <summary className="flex min-h-12 list-none items-center gap-1 text-sm font-semibold text-muted-foreground [&::-webkit-details-marker]:hidden">
            추천 기준과 순위 보류 자격{" "}
            <ChevronDown
              className="ml-auto size-5 text-faint group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="space-y-3 pb-2 text-xs leading-relaxed text-muted-foreground">
            <p>
              금융 업무 경험은 있지만 IT·회계 자격 공부는 처음인 직장인을 기준으로 한 추천
              초안이에요. 시험 범위·실기·선행 학습 부담을 비교한 추정이며 공식 난이도나 합격률
              순위는 아니에요. 개인의 경험에 따라 순서가 달라질 수 있어요.
            </p>
            <p>
              보유·퀘스트 등록 자격과 추가 점수가 없는 자격은 추천에서 빠져요. 같은 계열은 최고
              등급만, 목표 10점까지 실제로 오르는 점수를 표시해요. 어학·전문직·기사 자격은 추천
              대상에서 제외했어요.
            </p>
            <p>
              교육·응시 조건을 포함해도 응시 가능 여부가 확인된 것은 아니에요. 각 카드의 시험
              안내에서 본인 조건을 확인해 주세요. 자료 검토: {RECOMMENDATION_REVIEWED_ON}. 2027년
              변경 공고가 나오면 다시 확인해야 해요.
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
      </div>
    </section>
  );
}
