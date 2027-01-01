import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, type MouseEvent, type ReactNode } from "react";
import { whenIdle } from "@/lib/when-idle";
import { BrandMark } from "./PageHeader";
import { cn } from "@/lib/utils";

/** on이면(지금 탭) 속을 채운 그림, 아니면 선으로만 그린 그림. 색만이 아니라 모양으로도 지금 어디인지 보인다. */
function Icon({
  on,
  line,
  solid,
  className = "size-[26px]",
}: {
  on: boolean;
  line: ReactNode;
  solid: ReactNode;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill={on ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {on ? solid : line}
    </svg>
  );
}

// 채운 그림 안쪽의 선은 메뉴 바탕색으로 비워 낸다 (PC에서는 고른 메뉴에 바탕이 깔린다)
const CUT = { fill: "none", className: "stroke-card pc:stroke-secondary" } as const;

const TABS = [
  {
    to: "/calendar",
    label: "일정 달력",
    line: (
      <>
        <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" />
        <path d="M3.5 10h17M8 3v3.5M16 3v3.5" />
      </>
    ),
    solid: (
      <>
        <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" />
        <path d="M8 3v3.5M16 3v3.5" />
        <path d="M4.5 10h15" {...CUT} />
      </>
    ),
  },
  {
    to: "/levels",
    label: "레벨표",
    line: (
      <>
        <rect x="3.5" y="14" width="4.4" height="6.5" rx="1.4" />
        <rect x="9.8" y="9" width="4.4" height="11.5" rx="1.4" />
        <rect x="16.1" y="4" width="4.4" height="16.5" rx="1.4" />
      </>
    ),
    solid: (
      <>
        <rect x="3.5" y="14" width="4.4" height="6.5" rx="1.4" />
        <rect x="9.8" y="9" width="4.4" height="11.5" rx="1.4" />
        <rect x="16.1" y="4" width="4.4" height="16.5" rx="1.4" />
      </>
    ),
  },
  {
    to: "/",
    label: "내 레벨",
    line: (
      <>
        <path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0Z" />
        <path d="M7.5 5.5H4.4v1.2A3.6 3.6 0 0 0 8 10.3M16.5 5.5h3.1v1.2a3.6 3.6 0 0 1-3.6 3.6M12 14v3.5M8.5 20.5h7M9.6 20.5c0-1.7 1-3 2.4-3s2.4 1.3 2.4 3" />
      </>
    ),
    solid: (
      <>
        <path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0Z" />
        <path
          d="M7.5 5.5H4.4v1.2A3.6 3.6 0 0 0 8 10.3M16.5 5.5h3.1v1.2a3.6 3.6 0 0 1-3.6 3.6M12 14v3.5"
          fill="none"
        />
        <path d="M8.5 20.5h7M9.6 20.5c0-1.7 1-3 2.4-3s2.4 1.3 2.4 3" />
      </>
    ),
  },
  {
    to: "/training",
    label: "학습",
    line: (
      <>
        <path d="M12 7c-1.8-1.6-4.4-2.2-8-2.2v13c3.6 0 6.2.6 8 2.2 1.8-1.6 4.4-2.2 8-2.2v-13C16.4 4.8 13.8 5.4 12 7Z" />
        <path d="M12 7v13" />
      </>
    ),
    solid: (
      <>
        <path d="M12 7c-1.8-1.6-4.4-2.2-8-2.2v13c3.6 0 6.2.6 8 2.2 1.8-1.6 4.4-2.2 8-2.2v-13C16.4 4.8 13.8 5.4 12 7Z" />
        <path d="M12 7.6v11.4" {...CUT} />
      </>
    ),
  },
  {
    to: "/me",
    label: "내 정보",
    line: (
      <>
        <circle cx="12" cy="8" r="3.7" />
        <path d="M5 20c.8-3.6 3.6-5.6 7-5.6s6.2 2 7 5.6" />
      </>
    ),
    solid: (
      <>
        <circle cx="12" cy="8" r="3.7" />
        <path d="M5 20c.8-3.6 3.6-5.6 7-5.6s6.2 2 7 5.6Z" />
      </>
    ),
  },
] as const;

/** 지금 화면이 속한 탭. 안으로 들어간 화면(퀴즈, 관리자)도 자기 탭을 켜 둔다. */
function tabOf(pathname: string): string {
  if (pathname === "/quiz") return "/training";
  if (pathname === "/admin") return "/me";
  return pathname;
}

const useActiveTab = () => useRouterState({ select: (state) => tabOf(state.location.pathname) });

/** 이미 그 탭의 첫 화면이면 맨 위로 올라간다 (아이폰 탭 바와 같다) */
function useScrollToTop() {
  const router = useRouter();
  return (to: string) => (event: MouseEvent) => {
    if (router.state.location.pathname !== to || router.state.location.search["set"]) return;
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
}

// PC에서는 왼쪽부터 읽으므로 첫 화면(내 레벨)을 맨 앞에 둔다. 휴대폰은 엄지가 닿기 쉬운 가운데다
const TOP_ORDER = ["/", "/calendar", "/levels", "/training", "/me"];
const TOP_TABS = TOP_ORDER.flatMap((to) => TABS.filter((tab) => tab.to === to));

/** PC의 상단 메뉴. 휴대폰의 하단 탭과 같은 다섯 화면이고, 둘 중 하나만 보인다. */
export function TopNav() {
  const active = useActiveTab();
  const toTop = useScrollToTop();
  return (
    <nav
      aria-label="주요 메뉴"
      className="top-tabs bar-material sticky top-0 z-40 hidden border-b pc:block"
    >
      <div className="mx-auto flex h-(--topbar) max-w-pc items-center gap-8 pr-8 pl-9">
        <Link
          to="/"
          onClick={toTop("/")}
          className="press flex min-h-11 shrink-0 items-center gap-2 text-17 font-extrabold tracking-tight text-brand-green-ink"
        >
          <BrandMark className="size-7 shrink-0" />
          승진퀘스트
        </Link>
        <ul className="flex flex-1 items-center gap-1">
          {TOP_TABS.map(({ to, label, line, solid }) => {
            const on = active === to;
            return (
              <li key={to} className="last:ml-auto">
                <Link
                  to={to}
                  preload="intent"
                  preloadDelay={0}
                  activeOptions={{ exact: true, includeSearch: false }}
                  aria-current={on ? "page" : undefined}
                  onClick={toTop(to)}
                  className={cn(
                    "press flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-15 whitespace-nowrap",
                    on
                      ? "bg-secondary font-bold text-secondary-foreground"
                      : "font-semibold text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Icon on={on} line={line} solid={solid} className="size-5" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

/** 휴대폰의 하단 탭 */
export function BottomNav() {
  const router = useRouter();
  const active = useActiveTab();
  const toTop = useScrollToTop();

  // 첫 화면이 뜬 뒤 한가할 때 다른 탭의 코드와 데이터를 미리 받아 둔다. 탭을 누르면 기다리지 않고 바로 보인다.
  useEffect(() => {
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
    ).connection;
    if (connection?.saveData) return;
    if (connection?.effectiveType && connection.effectiveType !== "4g") return;
    return whenIdle(() => {
      for (const { to } of TABS) void router.preloadRoute({ to }).catch(() => {});
    });
  }, [router]);

  return (
    <nav
      aria-label="주요 메뉴"
      className="bottom-tabs bar-material fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md pc:hidden border-t border-border pb-[env(safe-area-inset-bottom,0px)]"
    >
      <ul className="grid grid-cols-5">
        {TABS.map(({ to, label, line, solid }) => {
          const on = active === to;
          return (
            <li key={to}>
              <Link
                to={to}
                preload="intent"
                preloadDelay={0}
                activeOptions={{ exact: true, includeSearch: false }}
                aria-current={on ? "page" : undefined}
                onClick={toTop(to)}
                className={cn(
                  "group flex h-16 flex-col items-center justify-center text-tab transition-colors -outline-offset-4",
                  on ? "font-bold text-primary" : "font-semibold text-muted-foreground",
                )}
              >
                <span className="flex flex-col items-center gap-0.5 transition-transform duration-100 group-active:scale-[0.94] motion-reduce:transition-none motion-reduce:group-active:scale-100">
                  <Icon on={on} line={line} solid={solid} />
                  {label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
