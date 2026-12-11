import type { ReactNode } from "react";
import { Skeleton } from "./ui/skeleton";

function StudyLoading({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-4">
        {children}
      </div>
    </div>
  );
}

export function StudyCoursesSkeleton() {
  return (
    <StudyLoading label="학습 자료를 불러오는 중…">
      {[0, 1].map((row) => (
        <div key={row} className="space-y-3 rounded-2xl border bg-card p-5">
          <Skeleton className="size-6 animate-none" />
          <Skeleton className="h-6 w-1/2 animate-none" />
          <Skeleton className="h-4 w-2/3 animate-none" />
          <Skeleton className="h-4 w-16 animate-none" />
        </div>
      ))}
    </StudyLoading>
  );
}

export function QuizLibrarySkeleton() {
  return (
    <StudyLoading label="문제집을 불러오는 중…">
      <div className="flex min-h-20 items-center gap-4 rounded-xl border bg-card px-4 py-4">
        <Skeleton className="size-5 shrink-0 animate-none" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-32 animate-none" />
          <Skeleton className="h-3 w-20 animate-none" />
        </div>
      </div>
      <div className="space-y-2.5 pt-2">
        <Skeleton className="h-5 w-24 animate-none" />
        {[0, 1].map((row) => (
          <div
            key={row}
            className="flex min-h-14 items-center justify-between rounded-xl border bg-card px-4"
          >
            <Skeleton className="h-4 w-20 animate-none" />
            <Skeleton className="h-4 w-12 animate-none" />
          </div>
        ))}
      </div>
    </StudyLoading>
  );
}

export function QuizPracticeSkeleton({ label = "문제를 불러오는 중…" }: { label?: string }) {
  return (
    <StudyLoading label={label}>
      <div className="space-y-3 rounded-3xl bg-[#087548] p-5">
        <Skeleton className="h-4 w-20 animate-none bg-white/20" />
        <Skeleton className="h-7 w-3/4 max-w-64 animate-none bg-white/20" />
        <Skeleton className="h-4 w-1/2 animate-none bg-white/20" />
        <Skeleton className="h-2 w-full animate-none rounded-full bg-white/20" />
        <div className="grid grid-cols-3 gap-2 pt-1">
          {[0, 1, 2].map((cell) => (
            <Skeleton key={cell} className="h-15 animate-none rounded-xl bg-white/10" />
          ))}
        </div>
      </div>
      <div className="space-y-3">
        <Skeleton className="h-6 w-32 animate-none" />
        <Skeleton className="h-17 w-full animate-none rounded-2xl" />
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-20 animate-none rounded-2xl" />
          <Skeleton className="h-20 animate-none rounded-2xl" />
        </div>
      </div>
    </StudyLoading>
  );
}
