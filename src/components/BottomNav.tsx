import { Link } from "@tanstack/react-router";
import { CalendarDays, ListOrdered, Trophy, UserRound } from "lucide-react";

const TABS = [
  { to: "/calendar", label: "일정 달력", icon: CalendarDays, exact: false },
  { to: "/levels", label: "레벨표", icon: ListOrdered, exact: false },
  { to: "/", label: "내 레벨", icon: Trophy, exact: true },
  { to: "/me", label: "내정보", icon: UserRound, exact: false },
] as const;

export function BottomNav() {
  return (
    <nav aria-label="주요 메뉴" className="fixed inset-x-0 bottom-0 z-40">
      <div className="mx-auto max-w-md border-t border-border bg-background pb-safe shadow-[0_-4px_16px_-8px_color-mix(in_oklab,var(--foreground)_18%,transparent)]">
        <ul className="grid grid-cols-4">
          {TABS.map(({ to, label, icon: Icon, exact }) => (
            <li key={to}>
              <Link
                to={to}
                activeOptions={{ exact, includeSearch: false }}
                className="group flex min-h-16 flex-col items-center justify-center gap-1 px-1 py-2 text-[0.8125rem] font-semibold text-muted-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-[status=active]:text-primary"
              >
                <span className="flex h-7 w-12 items-center justify-center rounded-full transition-colors group-data-[status=active]:bg-secondary">
                  <Icon className="size-5.5" aria-hidden="true" />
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
