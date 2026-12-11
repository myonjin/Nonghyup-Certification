import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { BookOpen, CalendarDays, ListOrdered, Trophy, UserRound } from "lucide-react";

const TABS = [
  { to: "/calendar", label: "일정 달력", icon: CalendarDays, exact: false },
  { to: "/levels", label: "레벨표", icon: ListOrdered, exact: false },
  { to: "/", label: "내 레벨", icon: Trophy, exact: true },
  { to: "/training", label: "학습", icon: BookOpen, exact: false },
  { to: "/me", label: "내정보", icon: UserRound, exact: false },
] as const;

export function BottomNav() {
  const router = useRouter();
  useEffect(() => {
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
    ).connection;
    if (
      !window.requestIdleCallback ||
      connection?.saveData ||
      (connection?.effectiveType && connection.effectiveType !== "4g")
    )
      return;

    // Warm the most-used data tabs after the current page has loaded.
    let task: number | undefined;
    const warmTabs = () => {
      task = window.requestIdleCallback(() => {
        void router.loadRouteChunk(router.routesByPath["/calendar"])?.catch(() => {});
        void router.loadRouteChunk(router.routesByPath["/training"])?.catch(() => {});
      });
    };
    if (document.readyState === "complete") warmTabs();
    else window.addEventListener("load", warmTabs, { once: true });
    return () => {
      window.removeEventListener("load", warmTabs);
      if (task !== undefined) window.cancelIdleCallback(task);
    };
  }, [router]);

  const inStudy = useRouterState({ select: (state) => state.location.pathname === "/quiz" });
  return (
    <nav aria-label="주요 메뉴" className="fixed inset-x-0 bottom-0 z-40">
      <div className="mx-auto max-w-md border-t border-border bg-card pb-safe shadow-[0_-6px_22px_-10px_color-mix(in_oklab,var(--foreground)_17%,transparent)]">
        <ul className="grid grid-cols-5 gap-1 px-2 py-1.5">
          {TABS.map(({ to, label, icon: Icon, exact }) => (
            <li key={to}>
              <Link
                to={to}
                preload="intent"
                preloadDelay={0}
                data-study-active={inStudy && to === "/training"}
                activeOptions={{ exact, includeSearch: false }}
                className="group flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl px-0.5 py-1 text-xs font-semibold text-muted-foreground outline-hidden transition-colors hover:bg-muted active:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-[status=active]:text-primary data-[study-active=true]:text-primary"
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
