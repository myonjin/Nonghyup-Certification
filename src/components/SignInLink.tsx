import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";

/** 로그인 화면으로 가는 링크. 로그인하면 지금 화면으로 돌아온다. */
export function SignInLink({ className, children }: { className?: string; children: ReactNode }) {
  const next = useRouterState({ select: (state) => state.location.href });
  return (
    <Link to="/auth" search={next === "/" ? {} : { next }} {...(className ? { className } : {})}>
      {children}
    </Link>
  );
}
