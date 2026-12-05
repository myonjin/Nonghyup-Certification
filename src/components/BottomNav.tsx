import { Link, useRouterState } from "@tanstack/react-router";
import { BookOpen, CalendarDays, ListOrdered, Trophy, UserRound } from "lucide-react";

const TABS = [
  { to: "/calendar", label: "일정 달력", icon: CalendarDays, exact: false },
  { to: "/levels", label: "레벨표", icon: ListOrdered, exact: false },
  { to: "/", label: "내 레벨", icon: Trophy, exact: true },
  { to: "/training", label: "학습", icon: BookOpen, exact: false },
  { to: "/me", label: "내정보", icon: UserRound, exact: false },
] as const;

export function BottomNav() {
  const inStudy = useRouterState({ select: (state) => state.location.pathname === "/quiz" });
  return (
    <nav aria-label="주요 메뉴" className="fixed inset-x-0 bottom-0 z-40">
      <div className="mx-auto max-w-md border-t border-border bg-card/95 pb-safe shadow-[0_-6px_22px_-10px_color-mix(in_oklab,var(--foreground)_17%,transparent)] backdrop-blur">
        <ul className="grid grid-cols-5 gap-1 px-2 py-1.5">
          {TABS.map(({ to, label, icon: Icon, exact }) => (
            <li key={to}>
              <Link
                to={to}
                preload="intent"
                data-study-active={inStudy && to === "/training"}
                activeOptions={{ exact, includeSearch: false }}
                className="group flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl px-0.5 py-1 text-xs font-semibold text-muted-foreground outline-hidden transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-[status=active]:text-primary data-[study-active=true]:text-primary"
              >
                <span className="flex h-7 w-12 items-center justify-center rounded-full motion-safe:transition-colors group-data-[status=active]:bg-secondary group-data-[study-active=true]:bg-secondary">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
