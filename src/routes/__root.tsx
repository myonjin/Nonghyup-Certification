import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { BottomNav } from "../components/BottomNav";
import { Toaster } from "../components/ui/sonner";
import { AuthProvider } from "../lib/auth";
import { reportLovableError } from "../lib/lovable-error-reporting";

const FONT_STYLESHEET =
  "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">페이지를 찾을 수 없어요</h2>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            내 레벨로 돌아가기
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          화면을 불러오지 못했어요
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">잠시 후 다시 시도해 주세요.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              void router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            다시 시도
          </button>
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            내 레벨로 돌아가기
          </Link>
        </div>
      </div>
    </div>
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
      { name: "theme-color", content: "#f9fbfa" },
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
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "preconnect", href: "https://cdn.jsdelivr.net", crossOrigin: "anonymous" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  useEffect(() => {
    // Paint with the system font while the optional web font loads.
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = FONT_STYLESHEET;
    document.head.append(link);
    return () => link.remove();
  }, []);

  return (
    <html lang="ko">
      <head>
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
        <a
          href="#page-content"
          className="sr-only z-50 rounded-xl bg-card px-4 py-3 text-sm font-bold text-primary shadow-sm focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          본문으로 바로가기
        </a>
        <div
          id="page-content"
          tabIndex={-1}
          className="mx-auto min-h-dvh max-w-md bg-background pb-tabbar outline-none sm:shadow-md"
        >
          <Outlet />
        </div>
        <BottomNav />
        <Toaster
          position="bottom-center"
          offset="5.5rem"
          mobileOffset="calc(5.5rem + env(safe-area-inset-bottom, 0px))"
        />
      </AuthProvider>
    </QueryClientProvider>
  );
}

function NavigationProgress() {
  const loading = useRouterState({ select: (state) => state.isLoading });
  if (!loading) return null;

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-0 z-50 mx-auto max-w-md">
      <span className="sr-only">화면을 불러오는 중</span>
      <span
        aria-hidden="true"
        className="navigation-progress block h-0.5 w-full origin-left bg-brand-blue"
      />
    </div>
  );
}
