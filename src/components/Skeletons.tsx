import type { ReactElement, ReactNode } from "react";
import { BackLink } from "@/components/BackLink";
import { PageHeader } from "@/components/PageHeader";
import { cn } from "@/lib/utils";

/*
 * 화면을 불러오는 동안 바로 보여 주는 뼈대. 실제 화면과 같은 자리·크기로 그려서 내용이 들어와도 덜컥이지 않게 한다.
 * - ...Bones: 화면 안에서 데이터만 기다릴 때
 * - ...Skeleton: 화면 코드를 받는 동안(각 화면의 pendingComponent). 제목은 실제 화면과 같은 것을 쓴다
 */

// 뼈대와 실제 화면이 같이 쓰는 설명. 서로 다르면 내용이 들어올 때 제목 아래가 흔들린다.
export const HOME_GOAL = "자격증 10점과 통신연수 5과목이 승진 목표예요";
export const LEVELS_NOTE = "10점이 Lv.100 · 0.5점마다 5레벨";
export const CALENDAR_NOTE = "접수 시작·마감, 시험일과 발표일";
export const STUDY_NOTE = "문제가 준비된 과정을 모았어요";

/** 바탕 위에 바로 놓는 뼈대 */
export function Bone({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-lg bg-track motion-reduce:animate-none", className)}
    />
  );
}

/** 흰 카드 위에 올라가는 옅은 뼈대 */
export function SoftBone({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-lg bg-muted motion-reduce:animate-none", className)}
    />
  );
}

/** 읽어 주는 프로그램에는 "불러오는 중"만 알리고 모양은 숨긴다 */
export function Loading({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">{label} 불러오는 중…</span>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}

/** 목록 카드: 왼쪽 두 줄, 오른쪽 한 칸 */
export function RowBones({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("divide-y rounded-2xl bg-card", className)}>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex min-h-18 items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0 flex-1 space-y-2">
            <SoftBone className="h-5 w-2/5" />
            <SoftBone className="h-4 w-3/5" />
          </div>
          <SoftBone className="h-5 w-12" />
        </div>
      ))}
    </div>
  );
}

function Screen({
  title,
  description,
  back,
  brand,
  children,
}: {
  title: string;
  description?: string;
  back?: ReactElement;
  brand?: boolean;
  children: ReactNode;
}) {
  return (
    <main aria-busy="true">
      <PageHeader
        title={title}
        {...(description ? { description } : {})}
        {...(back ? { back } : {})}
        {...(brand ? { brand } : {})}
      />
      <Loading label={title} className="px-4">
        {children}
      </Loading>
    </main>
  );
}

export function LevelCardBones() {
  return (
    <div className="mt-3">
      <SoftBone className="h-15 w-28 bg-brand-green/20" />
      <SoftBone className="mt-4 h-2.5 w-full rounded-full bg-brand-green/20" />
      <SoftBone className="mt-3 h-5 w-40 bg-brand-green/20" />
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <Screen title="내 레벨" description={HOME_GOAL} brand>
      <Bone className="h-[50px] w-full rounded-xl" />
      <div className="mt-3 rounded-2xl bg-accent p-5">
        <SoftBone className="h-5 w-24 bg-brand-green/20" />
        <LevelCardBones />
      </div>
      <RowBones rows={1} className="mt-3" />
      <Bone className="mt-6 h-6 w-28" />
      <RowBones rows={2} className="mt-3" />
    </Screen>
  );
}

export function LevelsSkeleton() {
  return (
    <Screen title="레벨표" description={LEVELS_NOTE}>
      <Bone className="mb-3 h-12 w-full rounded-2xl" />
      <Bone className="h-12 w-full rounded-xl" />
      <Bone className="mt-2 h-[50px] w-full rounded-xl" />
      <Bone className="mt-5 h-5 w-24" />
      <RowBones rows={6} className="mt-4" />
    </Screen>
  );
}

export function MonthBones() {
  return (
    <div className="rounded-2xl bg-card px-1.5 py-2">
      <SoftBone className="mx-auto my-2 h-7 w-32" />
      <div className="grid grid-cols-7 gap-1 px-1 pt-3">
        {Array.from({ length: 35 }, (_, day) => (
          <SoftBone key={day} className="h-11 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

export function CalendarSkeleton() {
  return (
    <Screen title="일정 달력" description={CALENDAR_NOTE}>
      <Bone className="h-[50px] w-full rounded-xl" />
      <Bone className="mt-2 h-12 w-full rounded-xl" />
      <div className="mt-3">
        <MonthBones />
      </div>
    </Screen>
  );
}

export function StudyCoursesBones() {
  return (
    <Loading label="학습 자료">
      <RowBones rows={4} />
    </Loading>
  );
}

/** 통신연수 과목 안: 총문제 버튼, 기출과 연습문제 */
export function TrainingBones() {
  return (
    <Loading label="통신연수 문제">
      <Bone className="h-20 w-full rounded-2xl" />
      <RowBones rows={2} className="mt-3" />
    </Loading>
  );
}

export function StudySkeleton() {
  return (
    <Screen title="학습" description={STUDY_NOTE}>
      <Bone className="h-[50px] w-full rounded-xl" />
      <Bone className="mt-3 h-12 w-full rounded-xl" />
      <RowBones rows={4} className="mt-3" />
    </Screen>
  );
}

export function MeSkeleton() {
  return (
    <Screen title="내 정보">
      <RowBones rows={4} />
      <RowBones rows={3} className="mt-3" />
    </Screen>
  );
}

export function QuizLibraryBones() {
  return (
    <Loading label="문제집">
      <Bone className="h-20 w-full rounded-2xl" />
      <Bone className="mt-6 h-6 w-28" />
      <RowBones rows={3} className="mt-3" />
    </Loading>
  );
}

export function QuizPracticeBones({ label = "문제" }: { label?: string }) {
  return (
    <Loading label={label}>
      <div className="rounded-2xl bg-hero p-5">
        <SoftBone className="h-5 w-24 bg-hero-fill" />
        <SoftBone className="mt-2 h-8 w-3/4 max-w-64 bg-hero-fill" />
        <SoftBone className="mt-3 h-5 w-1/2 bg-hero-fill" />
        <SoftBone className="mt-3 h-2 w-full rounded-full bg-hero-fill" />
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[0, 1, 2].map((cell) => (
            <SoftBone key={cell} className="h-16 rounded-xl bg-hero-fill" />
          ))}
        </div>
      </div>
      <Bone className="mt-6 h-6 w-36" />
      <Bone className="mt-3 h-17 w-full rounded-2xl" />
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Bone className="h-32 rounded-2xl" />
        <Bone className="h-32 rounded-2xl" />
      </div>
    </Loading>
  );
}

export function QuizSkeleton() {
  return (
    <main aria-busy="true">
      <PageHeader
        title="자격증 학습"
        back={<BackLink to="/training" replace label="학습 목록으로" />}
      />
      <div className="px-4">
        <QuizLibraryBones />
      </div>
    </main>
  );
}
