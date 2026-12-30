import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getSupabase, isSupabaseConfigured } from "./supabase";

type AuthState = {
  user: User | null;
  // False until the browser has checked for a saved session.
  ready: boolean;
  // False when the app was built without Supabase keys.
  configured: boolean;
};

const AuthContext = createContext<AuthState>({ user: null, ready: false, configured: false });

const sameUser = (a: User | null, b: User | null) =>
  a?.id === b?.id && a?.updated_at === b?.updated_at;

// The one place that listens for sign-in changes.
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const [state, setState] = useState<{ user: User | null; ready: boolean }>({
    user: null,
    ready: false,
  });
  // undefined: 아직 확인하기 전
  const signedInAs = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setState({ user: null, ready: true });
      return;
    }
    let active = true;
    // 같은 사람이면 화면을 다시 그리지 않는다.
    const show = (user: User | null) =>
      setState((previous) =>
        previous.ready && sameUser(previous.user, user) ? previous : { user, ready: true },
      );
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        const user = data.session?.user ?? null;
        signedInAs.current ??= user?.id ?? null;
        show(user);
      })
      .catch(() => {
        if (active) show(null);
      });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const user = session?.user ?? null;
      const before = signedInAs.current;
      signedInAs.current = user?.id ?? null;
      show(user);
      // Supabase는 앱으로 돌아올 때마다 SIGNED_IN을 다시 보낸다. 사람이 바뀌었을 때만 새로 받는다.
      const changed = before !== undefined && before !== (user?.id ?? null);
      if (!changed && event !== "USER_UPDATED") return;
      void router.invalidate();
      if (user) void queryClient.invalidateQueries({ queryKey: ["me"] });
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [queryClient, router]);

  const value = useMemo(() => ({ ...state, configured }), [state, configured]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  return useContext(AuthContext);
}
