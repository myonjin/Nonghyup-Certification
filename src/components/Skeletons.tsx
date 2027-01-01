import type { ReactElement, ReactNode } from "react";
import { BackLink } from "@/components/BackLink";
import { PageHeader } from "@/components/PageHeader";
import { cn } from "@/lib/utils";

/*
 * 화면을 불러오는 동안 바로 보여 주는 뼈대. 실제 화면과 같은 자리·크기로 그려서 내용이 들어와도 덜컥이지 않게 한다.
 * - ...Bones: 화면 안에서 데이터만 기다릴 때
 * - PC 배치(pc:)도 실제 화면과 같이 둔다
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
      <Bone className="h-[50px] w-full rounded-xl pc:hidden" />
      <div className="pc:mt-1 pc:grid pc:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] pc:items-start pc:gap-x-6">
        <div className="contents pc:col-span-full pc:block pc:min-h-68 pc:rounded-3xl pc:bg-accent pc:py-6 pc:pr-[59%] pc:pl-8">
          <div className="mt-3 rounded-2xl bg-accent p-5 pc:mt-0 pc:p-0">
            <SoftBone className="h-5 w-24 bg-brand-green/20" />
            <LevelCardBones />
          </div>
          <RowBones rows={1} className="mt-3" />
        </div>
        <div>
          <Bone className="mt-6 h-6 w-28" />
          <RowBones rows={2} className="mt-3" />
        </div>
        <div className="hidden pc:block">
          <Bone className="mt-6 h-6 w-44" />
          <RowBones rows={4} className="mt-3" />
        </div>
      </div>
    </Screen>
  );
}

export function LevelsSkeleton() {
  return (
    <Screen title="레벨표" description={LEVELS_NOTE}>
      <div className="pc:grid pc:grid-cols-[288px_minmax(0,1fr)] pc:grid-rows-[auto_1fr] pc:gap-x-6">
        <Bone className="mb-3 h-12 w-full rounded-2xl pc:col-start-2" />
        <div className="pc:col-start-1 pc:row-span-2 pc:row-start-1">
          <Bone className="h-12 w-full rounded-xl" />
          <Bone className="mt-2 h-[50px] w-full rounded-xl" />
          <Bone className="mt-5 h-5 w-24" />
        </div>
        <RowBones rows={6} className="mt-4 pc:col-start-2" />
      </div>
    </Screen>
  );
}

export function MonthBones() {
  return (
    <div className="@container rounded-2xl bg-card px-1.5 py-2">
      <SoftBone className="mx-auto my-2 h-7 w-32" />
      <div className="grid grid-cols-7 gap-1 px-1 pt-3">
        {Array.from({ length: 35 }, (_, day) => (
          <SoftBone key={day} className="h-11 rounded-xl pc:h-16 @xl:h-20" />
        ))}
      </div>
    </div>
  );
}

export function CalendarSkeleton() {
  return (
    <Screen title="일정 달력" description={CALENDAR_NOTE}>
      <div className="pc:flex pc:gap-3">
        <Bone className="h-[50px] w-full rounded-xl pc:w-80" />
        <Bone className="mt-2 h-12 w-full rounded-xl pc:mt-0 pc:h-[50px] pc:w-64" />
      </div>
      <div className="mt-3 pc:mt-5 pc:grid pc:grid-cols-[minmax(0,1fr)_340px] pc:items-start pc:gap-x-5">
        <MonthBones />
        <div className="hidden pc:block">
          <Bone className="h-16 w-full rounded-2xl" />
          <Bone className="mt-8 h-6 w-24" />
          <RowBones rows={3} className="mt-4" />
        </div>
      </div>
    </Screen>
  );
}

/** 휴대폰은 한 카드에 줄로, PC는 두 단 카드로 */
const COURSE_GRID =
  "pc:grid pc:grid-cols-2 pc:gap-3 pc:divide-y-0 pc:rounded-none pc:bg-transparent pc:*:rounded-2xl pc:*:bg-card";

export function StudyCoursesBones() {
  return (
    <Loading label="학습 자료">
      <RowBones rows={4} className={COURSE_GRID} />
    </Loading>
  );
}

/** 통신연수 과목 안: 총문제 버튼, 기출과 연습문제 */
export function TrainingBones() {
  return (
    <Loading label="통신연수 문제">
      <div className="pc:grid pc:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] pc:gap-x-6">
        <div>
          <Bone className="h-20 w-full rounded-2xl" />
          <RowBones rows={2} className="mt-3" />
        </div>
        <Bone className="hidden h-20 w-full rounded-2xl pc:block" />
      </div>
    </Loading>
  );
}

export function StudySkeleton() {
  return (
    <Screen title="학습" description={STUDY_NOTE}>
      <div className="pc:flex pc:gap-3">
        <Bone className="h-[50px] w-full rounded-xl pc:w-80" />
        <Bone className="mt-3 h-12 w-full rounded-xl pc:mt-0 pc:h-[50px] pc:w-96" />
      </div>
      <RowBones rows={4} className={cn("mt-3 pc:mt-5", COURSE_GRID)} />
    </Screen>
  );
}

export function MeBones() {
  return (
    <div className="pc:grid pc:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] pc:items-start pc:gap-x-6">
      <RowBones rows={4} />
      <RowBones rows={3} className="mt-3 pc:mt-0" />
    </div>
  );
}

export function MeSkeleton() {
  return (
    <Screen title="내 정보">
      <MeBones />
    </Screen>
  );
}

export function QuizLibraryBones() {
  return (
    <Loading label="문제집">
      <div className="pc:grid pc:grid-cols-2 pc:gap-x-3">
        <Bone className="h-20 w-full rounded-2xl pc:col-span-2" />
        <Bone className="mt-6 h-6 w-28 pc:col-span-2" />
        <RowBones rows={3} className={cn("mt-3 pc:col-span-2", COURSE_GRID)} />
      </div>
    </Loading>
  );
}

export function QuizPracticeBones({ label = "문제" }: { label?: string }) {
  return (
    <Loading label={label}>
      <div className="pc:grid pc:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] pc:items-start pc:gap-x-6">
        <div>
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
        </div>
        <RowBones rows={4} className="hidden pc:block" />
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
