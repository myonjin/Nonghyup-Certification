import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { movedByDevice, trackHistory } from "./lib/app-history";
import { transitionTypes } from "./lib/nav-transition";
import { captureOAuthReturn } from "./lib/oauth";
import { primeAccount } from "./lib/user-data";
import { routeTree } from "./routeTree.gen";

// 화면 데이터를 브라우저 메모리에 두고 다시 쓰는 시간. 탭을 오갈 때 서버를 다시 기다리지 않는다.
// 오래돼 보이지 않게: 저장·삭제하면 바로 새로 받고, 1분 넘게 떠났다 오면 RefreshOnReturn이 새로 받는다.
const FRESH_MS = 3 * 60_000;

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: FRESH_MS,
        gcTime: 30 * 60_000,
        // Supabase 라이브러리가 1·2·4초 뒤에 이미 세 번 다시 시도한다. 여기서 또 하면 실패를 알리는 데 15초가 걸린다.
        retry: false,
        refetchOnWindowFocus: false,
      },
    },
  });

  // 전환 종류(types)를 모르는 브라우저에서는 검색어 한 글자마다 화면이 깜빡이므로 전환을 아예 쓰지 않는다.
  const animates =
    typeof window !== "undefined" &&
    !!window.CSS?.supports?.("selector(:active-view-transition-type(a))");

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
    // 코드를 받는 데 0.12초가 넘게 걸리면 뼈대 화면(각 화면의 pendingComponent)을 먼저 보인다.
    defaultPendingMs: 120,
    defaultPendingMinMs: 200,
    ...(animates
      ? {
          defaultViewTransition: {
            types: ({ fromLocation, toLocation }) =>
              movedByDevice() ? false : transitionTypes(fromLocation, toLocation),
          },
        }
      : {}),
  });

  if (typeof window !== "undefined") {
    trackHistory(router);
    captureOAuthReturn();
    primeAccount(queryClient);
  }

  return router;
};
