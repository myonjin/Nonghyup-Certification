import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import fontCss from "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css?url";
import appCss from "../styles.css?url";
import { BottomNav, TopNav } from "../components/AppNav";
import { MessageScreen } from "../components/MessageScreen";
import { RefreshOnReturn } from "../components/RefreshOnReturn";
import { Toaster } from "../components/ui/sonner";
import { AuthProvider } from "../lib/auth";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { supabaseOrigin } from "../lib/supabase";

const DATA_ORIGIN = supabaseOrigin();

function NotFoundComponent() {
  return (
    <MessageScreen title="없는 화면이에요">주소가 바뀌었거나 지워진 화면이에요.</MessageScreen>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <MessageScreen
      title="화면을 불러오지 못했어요"
      onRetry={() => {
        void router.invalidate();
        reset();
      }}
    >
      잠시 후 다시 시도해 주세요. 계속 안 되면 새로고침해 보세요.
    </MessageScreen>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Each content route, / included, sets its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "승진퀘스트" },
      {
        name: "description",
        content:
          "자격 취득으로 쌓는 승진 점수를 레벨로 확인하고, 다음 자격과 시험 일정을 챙기는 개인용 트래커",
      },
      { name: "apple-mobile-web-app-title", content: "승진퀘스트" },
      { name: "mobile-web-app-capable", content: "yes" },
      { property: "og:title", content: "승진퀘스트" },
      {
        property: "og:description",
        content:
          "자격 취득으로 쌓는 승진 점수를 레벨로 확인하고, 다음 자격과 시험 일정을 챙기는 개인용 트래커",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      // 화면이 그려지는 동안 데이터 서버와 미리 연결해 둔다.
      ...(DATA_ORIGIN
        ? [{ rel: "preconnect", href: DATA_ORIGIN, crossOrigin: "anonymous" as const }]
        : []),
      { rel: "stylesheet", href: appCss },
      // 글꼴은 우리 서버에서 받는다. 화면에 나온 글자가 든 조각만 내려받고, 한 번 받으면 오래 남는다.
      // 화면이 뜬 뒤에 붙이면 열 때마다 글자가 한 번씩 바뀌며 흔들린다.
      { rel: "stylesheet", href: fontCss },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <head>
        {/* 브라우저 위쪽 띠 색. styles.css의 --background와 같은 값이다 (메타 태그에는 CSS 변수를 못 쓴다).
            head()에 두면 이름이 같은 메타는 하나만 남아서 여기에 직접 적는다. */}
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#f2f5f3" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0e1311" />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <NavigationProgress />
        <RefreshOnReturn />
        <a
          href="#page-content"
          className="sr-only z-50 rounded-xl bg-card px-4 py-3 text-sm font-bold text-primary shadow-sm focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          본문으로 바로가기
        </a>
        <TopNav />
        <div
          id="page-content"
          tabIndex={-1}
          className="mx-auto min-h-[calc(100dvh-var(--topbar))] max-w-md pb-tabbar outline-none pc:max-w-pc pc:px-4 pc:pb-16"
        >
          <Outlet />
        </div>
        <BottomNav />
        <Toaster
          theme="system"
          position="bottom-center"
          offset={{ bottom: "calc(var(--tabbar) + 12px)" }}
          mobileOffset={{ bottom: "calc(var(--tabbar) + 12px)", left: 16, right: 16 }}
        />
      </AuthProvider>
    </QueryClientProvider>
  );
}

function NavigationProgress() {
  const loading = useRouterState({ select: (state) => state.isLoading });
  if (!loading) return null;

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 mx-auto max-w-md pc:max-w-none"
    >
      <span className="sr-only">화면을 불러오는 중</span>
      <span
        aria-hidden="true"
        className="navigation-progress block h-0.5 w-full origin-left bg-brand-blue"
      />
    </div>
  );
}
