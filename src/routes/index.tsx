import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays, Check, ListOrdered, LogIn, Star, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { CredentialDialog, type CredentialDialogState } from "@/components/CredentialDialog";
import { GainBadge } from "@/components/GainBadge";
import { LevelTrack } from "@/components/LevelTrack";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { FAMILIES, getCert } from "@/lib/catalog";
import { defaultScheduleYear, formatKoreanDate, kstTodayIso, parseIso } from "@/lib/kst";
import { MAX_LEVEL, MAX_POINTS, computeGain, computeStanding, formatPoints } from "@/lib/level";
import { CALENDAR_CERT_IDS, approvedScheduleQuery } from "@/lib/schedule";
import { pageHead } from "@/lib/seo";
import { useCredentials, useProfile, useUserMutations, useWishlist } from "@/lib/user-data";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => pageHead("내 레벨", "보유 자격으로 쌓은 승진 점수와 레벨, 다음에 도전할 퀘스트를 한눈에 확인하세요."),
  component: MyLevelPage,
});

function MyLevelPage() {
  const { user, ready, configured } = useAuth();
  const credentials = useCredentials();
  const wishlist = useWishlist();
  const profile = useProfile();
  const { setWishlisted } = useUserMutations();
  const [dialog, setDialog] = useState<CredentialDialogState | null>(null);

  const ownedIds = (credentials.data ?? []).map((c) => c.cert_id);
  const questIds = (wishlist.data ?? []).filter((id) => getCert(id) && !ownedIds.includes(id));
  const standing = computeStanding(ownedIds);
  const withQuests = computeStanding([...ownedIds, ...questIds]);
  const remaining = MAX_POINTS - standing.points;
  const name = profile.data?.display_name;
  const schedule = useQuery({ ...approvedScheduleQuery(defaultScheduleYear()), enabled: questIds.some((id) => CALENDAR_CERT_IDS.has(id)) });
  const today = kstTodayIso();
  const upcoming = new Map<string, { start: string | null; end: string | null; year: number; month: number }>();
  for (const row of schedule.data?.rows ?? []) {
    if (!questIds.includes(row.cert_id)) continue;
    const deadline = row.reg_end ?? row.reg_start;
    if (!deadline || deadline < today) continue;
    const nextDate = row.reg_start && row.reg_start >= today ? row.reg_start : deadline;
    const date = parseIso(nextDate);
    if (!date) continue;
    const current = upcoming.get(row.cert_id);
    if (current && (current.end ?? current.start ?? "") <= deadline) continue;
    upcoming.set(row.cert_id, { start: row.reg_start, end: row.reg_end, year: date.year, month: date.month });
  }


  return (
    <main>
      <PageHeader title="내 레벨" description={name ? `${name}님의 승진 퀘스트 현황` : "자격으로 쌓는 승진 점수"} />

      <section aria-label="현재 레벨" className="mx-5 rounded-3xl border border-brand-green/25 bg-gradient-to-br from-accent via-accent to-brand-green/15 p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-2 text-sm font-semibold">
          <span className="text-brand-green-ink">현재 레벨</span>
          <span className="rounded-full bg-brand-gold-soft px-2.5 py-1 text-xs text-brand-gold-ink">목표 Lv.{MAX_LEVEL}</span>
        </div>
        <div className="flex items-end justify-between gap-3">
          <p className="flex items-baseline gap-2">
            <span className="text-xl font-bold text-brand-green-ink">Lv.</span>
            <span data-testid="level-value" className="text-6xl leading-none text-brand-green-ink sm:text-7xl font-extrabold tracking-tight tabular-nums">
              {standing.level}
            </span>
          </p>
          <p className="pb-1 text-right text-base text-muted-foreground">
            <span data-testid="points-value" className="text-2xl font-bold text-foreground tabular-nums">
              {formatPoints(standing.points)}
            </span>{" "}
            / {MAX_POINTS}점
          </p>
        </div>
        <div className="mt-5">
          <LevelTrack level={standing.level} preview={withQuests.level} />
        </div>
        <p className="mt-4 text-base text-muted-foreground">
          {standing.level >= MAX_LEVEL
            ? "만점입니다. 최고 레벨에 도달했어요!"
            : `Lv.${MAX_LEVEL}까지 ${formatPoints(remaining)}점 남았어요.`}
        </p>
        {standing.rawPoints > MAX_POINTS ? (
          <p className="mt-1 text-sm text-muted-foreground">
            보유 점수 합계는 {formatPoints(standing.rawPoints)}점이지만 {MAX_POINTS}점까지만 반영됩니다.
          </p>
        ) : null}
      </section>

      {ready && !user ? (
        <section className="mx-5 mt-4 rounded-2xl bg-secondary p-4">
          <p className="text-base font-semibold text-secondary-foreground">
            {configured ? "로그인하면 내 자격과 레벨을 저장할 수 있어요." : "계정 서버가 아직 연결되지 않았습니다."}
          </p>
          <p className="mt-1 text-sm text-secondary-foreground">
            {configured ? "처음에는 Lv 0에서 시작합니다." : "레벨표와 일정 달력은 그대로 볼 수 있습니다."}
          </p>
          {configured ? (
            <Button asChild size="touch" className="mt-3 w-full">
              <Link to="/auth">
                <LogIn aria-hidden="true" />
                로그인 / 회원가입
              </Link>
            </Button>
          ) : null}
        </section>
      ) : null}

      <section className="mt-7 px-5" aria-labelledby="quest-heading">
        <div className="flex items-center justify-between gap-3">
          <h2 id="quest-heading" className="flex items-center gap-2 text-xl font-bold">
            <Star className="size-5 fill-brand-gold text-brand-gold-ink" aria-hidden="true" />
            나의 승진 경로
          </h2>
          <Button asChild variant="ghost" className="h-10 text-base text-primary">
            <Link to="/levels">
              <ListOrdered aria-hidden="true" />
              레벨표에서 담기
            </Link>
          </Button>
        </div>
        <ol className="relative mt-4 ml-3 space-y-4 border-l-2 border-brand-green/30 pl-5">
          <li className="relative">
            <span aria-hidden="true" className="absolute -left-[1.7rem] top-2 size-3 rounded-full bg-brand-green ring-4 ring-background" />
            <p className="font-bold">Lv.{standing.level} · 현재</p>
            <p className="text-sm text-muted-foreground">{formatPoints(standing.points)}점 반영</p>
          </li>
          {questIds.length === 0 ? (
            <li className="relative rounded-2xl border border-dashed border-border p-3 text-sm text-muted-foreground">
              <span aria-hidden="true" className="absolute -left-[1.7rem] top-4 size-3 rounded-full bg-brand-blue ring-4 ring-background" />
              레벨표에서 다음에 취득할 자격을 담아보세요.
            </li>
          ) : (
            <li className="relative">
              <span aria-hidden="true" className="absolute -left-[1.7rem] top-2 size-3 rounded-full bg-brand-blue ring-4 ring-background" />
              <p className="font-bold">퀘스트 모두 달성하면 Lv.{withQuests.level}</p>
              <p className="text-sm text-muted-foreground">현재보다 +{withQuests.level - standing.level}레벨</p>
              <ul className="mt-3 grid gap-3">
                {questIds.map((id) => {
                  const cert = getCert(id);
                  if (!cert) return null;
                  const registration = upcoming.get(cert.id);
                  return (
                    <li key={id} className="rounded-2xl border border-brand-blue/20 bg-brand-blue/5 p-3">
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                        <div className="min-w-0">
                          <p className="text-base font-semibold">{cert.name}</p>
                          <GainBadge gain={computeGain(ownedIds, id)} className="mt-2" />
                          {registration ? (
                            <Link
                              to="/calendar"
                              search={{ y: registration.year, m: registration.month, cert: id }}
                              className="mt-2 flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary underline underline-offset-2"
                            >
                              <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
                              {registration.start && registration.end
                                ? `접수 ${formatKoreanDate(registration.start)} ~ ${formatKoreanDate(registration.end)}`
                                : registration.start
                                  ? `접수 시작 ${formatKoreanDate(registration.start)}`
                                  : `접수 마감 ${formatKoreanDate(registration.end ?? "")}`}
                            </Link>
                          ) : null}
                        </div>
                        <Button
                          variant="ghost"
                          size="touch-icon"
                          aria-label={`${cert.name} 퀘스트에서 빼기`}
                          onClick={() =>
                            setWishlisted.mutate(
                              { certId: id, on: false },
                              { onError: (e) => toast.error(`변경하지 못했습니다. ${e.message}`) },
                            )
                          }
                        >
                          <X aria-hidden="true" />
                        </Button>
                      </div>
                      <Button
                        variant="outline"
                        className="mt-3 h-11 w-full rounded-xl text-base"
                        onClick={() => setDialog({ mode: "add", certId: id })}
                      >
                        <Check aria-hidden="true" />
                        취득했어요
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </li>
          )}
          <li className="relative">
            <span aria-hidden="true" className="absolute -left-[1.7rem] top-2 size-3 rounded-full bg-brand-gold ring-4 ring-background" />
            <p className="font-bold">Lv.{MAX_LEVEL} · 승진 목표</p>
            <p className="text-sm text-muted-foreground">{MAX_POINTS}점 {standing.level === MAX_LEVEL ? "달성 완료" : "달성"}</p>
          </li>
        </ol>
      </section>

      <section className="mt-8 px-5 pb-8" aria-labelledby="counted-heading">
        <h2 id="counted-heading" className="text-xl font-bold">
          반영된 자격
        </h2>
        {standing.counted.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-border p-5 text-base text-muted-foreground">
            아직 등록한 자격이 없습니다. 내정보에서 취득한 자격을 등록하면 레벨이 올라갑니다.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-2xl border border-border">
            {standing.counted.map((cert) => (
              <li key={cert.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
                <span className="min-w-0 text-base font-semibold">{cert.name}</span>
                <span className="shrink-0 text-base font-bold text-brand-green-ink tabular-nums">
                  +{formatPoints(cert.points)}점
                </span>
              </li>
            ))}
            {standing.shadowed.map((cert) => (
              <li key={cert.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 text-muted-foreground">
                <span className="min-w-0">
                  <span className="block text-base font-semibold">{cert.name}</span>
                  <span className="block text-sm">
                    {cert.family ? FAMILIES[cert.family] : "같은 계열"}의 상위 등급만 반영됩니다
                  </span>
                </span>
                <span className="shrink-0 text-base font-semibold">미반영</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <CredentialDialog state={dialog} ownedIds={ownedIds} onClose={() => setDialog(null)} />
    </main>
  );
}
