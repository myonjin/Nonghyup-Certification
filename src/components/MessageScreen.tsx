import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** 없는 화면, 예상하지 못한 오류처럼 할 말과 다음 할 일만 있는 화면. */
export function MessageScreen({
  title,
  children,
  onRetry,
}: {
  title: string;
  children: ReactNode;
  onRetry?: () => void;
}) {
  return (
    <main className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center">
      <h1 className="text-xl font-extrabold tracking-tight">{title}</h1>
      <p className="mt-2 text-15 text-muted-foreground">{children}</p>
      <div className="mt-6 grid w-full max-w-72 gap-2">
        {onRetry ? (
          <Button type="button" size="touch" onClick={onRetry}>
            다시 시도
          </Button>
        ) : null}
        <Button asChild size="touch" variant={onRetry ? "ghost" : "default"}>
          <Link to="/">내 레벨로 가기</Link>
        </Button>
      </div>
    </main>
  );
}
