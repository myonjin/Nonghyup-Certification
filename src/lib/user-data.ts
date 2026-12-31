import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useAuth } from "./auth";
import { getSupabase } from "./supabase";

export type CredentialRow = { cert_id: string; acquired_on: string | null };
export type NewCredential = { certId: string; acquiredOn: string | null };

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error("서버 연결이 설정되지 않았습니다.");
  return supabase;
}

const meKey = (userId: string | null, name: string) => ["me", userId, name] as const;

const credentialsQuery = (userId: string | null) =>
  queryOptions({
    queryKey: meKey(userId, "credentials"),
    queryFn: async (): Promise<CredentialRow[]> => {
      const { data, error } = await client()
        .from("user_credentials")
        .select("cert_id, acquired_on")
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as CredentialRow[];
    },
  });

const wishlistQuery = (userId: string | null) =>
  queryOptions({
    queryKey: meKey(userId, "wishlist"),
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await client()
        .from("user_wishlist")
        .select("cert_id, created_at")
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      return ((data ?? []) as { cert_id: string }[]).map((row) => row.cert_id);
    },
  });

const profileQuery = (userId: string | null) =>
  queryOptions({
    queryKey: meKey(userId, "profile"),
    queryFn: async (): Promise<{ display_name: string | null; leaderboard_show_name: boolean }> => {
      const { data, error } = await client()
        .from("profiles")
        .select("display_name, leaderboard_show_name")
        .maybeSingle();
      if (error) throw new Error(error.message);
      return {
        display_name: data?.display_name ?? null,
        leaderboard_show_name: data?.leaderboard_show_name === true,
      };
    },
  });

/**
 * 로그인해 둔 사람이 앱을 열면, 화면이 준비되기를 기다리지 않고 내 자격·퀘스트·프로필을 동시에 받기 시작한다.
 * 라우터를 만들 때 브라우저에서 한 번 부른다 (src/router.tsx).
 */
export function primeAccount(queryClient: QueryClient) {
  void getSupabase()
    ?.auth.getSession()
    .then(({ data }) => {
      const userId = data.session?.user.id;
      if (!userId) return;
      void queryClient.prefetchQuery(credentialsQuery(userId));
      void queryClient.prefetchQuery(wishlistQuery(userId));
      void queryClient.prefetchQuery(profileQuery(userId));
    })
    .catch(() => {});
}

// Signed-out visitors and brand-new accounts both get an empty list, so levels start at zero.
export function useCredentials() {
  const { user } = useAuth();
  return useQuery({ ...credentialsQuery(user?.id ?? null), enabled: !!user });
}

export function useWishlist() {
  const { user } = useAuth();
  return useQuery({ ...wishlistQuery(user?.id ?? null), enabled: !!user });
}

export function useProfile() {
  const { user } = useAuth();
  return useQuery({ ...profileQuery(user?.id ?? null), enabled: !!user });
}

/** 관리자인지. 아직 확인하는 중이면 null */
export function useIsAdmin(): boolean | null {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: meKey(user?.id ?? null, "is-admin"),
    enabled: !!user,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await client().from("user_roles").select("role").eq("role", "admin");
      if (error) return false;
      return (data ?? []).length > 0;
    },
  });
  if (user && query.isPending) return null;
  return query.data === true;
}

/** 퀘스트 목록에 넣거나 뺀 결과. 담은 순서를 지킨다. */
export function withWish(ids: readonly string[], certId: string, on: boolean): string[] {
  const rest = ids.filter((id) => id !== certId);
  return on ? [...rest, certId] : rest;
}

/*
 * 저장은 화면을 먼저 바꾸고 서버에 보낸다. 서버를 기다리는 동안 별이나 목록이 멈춰 보이지 않는다.
 * 실패하면 원래대로 되돌리고, 끝나면 서버의 값을 뒤에서 다시 받는다(기다리지 않는다).
 */
export function useUserMutations() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const id = user?.id ?? null;
  const credentialsKey = credentialsQuery(id).queryKey;
  const wishlistKey = wishlistQuery(id).queryKey;
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["me", id] });
  const userId = () => {
    if (!user) throw new Error("로그인이 필요합니다.");
    return user.id;
  };

  const saveCredentials = useMutation({
    // acquiredOn은 인정 기간이 있는 어학만 준다. 기간이 끝난 어학을 다시 등록하면 합격일을 새로 쓴다.
    mutationFn: async (added: readonly NewCredential[]) => {
      const rows = added.map(({ certId, acquiredOn }) => ({
        user_id: userId(),
        cert_id: certId,
        acquired_on: acquiredOn,
      }));
      for (const dated of [false, true]) {
        const batch = rows.filter((row) => !!row.acquired_on === dated);
        if (!batch.length) continue;
        const { error } = await client()
          .from("user_credentials")
          .upsert(batch, { onConflict: "user_id,cert_id", ignoreDuplicates: !dated });
        if (error) throw new Error(error.message);
      }
      // An acquired certification is a finished quest. 없는 퀘스트를 지우러 서버에 다녀오지 않는다.
      const certIds = added.map(({ certId }) => certId);
      const wishes = queryClient.getQueryData(wishlistKey);
      const finished = wishes?.filter((certId) => certIds.includes(certId)) ?? certIds;
      if (finished.length)
        await client()
          .from("user_wishlist")
          .delete()
          .eq("user_id", userId())
          .in("cert_id", finished);
    },
    onSuccess: (_result, added) => {
      const dates = new Map(added.map(({ certId, acquiredOn }) => [certId, acquiredOn]));
      queryClient.setQueryData(credentialsKey, (rows) => {
        if (!rows) return rows;
        const owned = new Set(rows.map((row) => row.cert_id));
        return [
          ...added
            .filter(({ certId }) => !owned.has(certId))
            .map(({ certId, acquiredOn }) => ({ cert_id: certId, acquired_on: acquiredOn })),
          ...rows.map((row) => ({
            ...row,
            acquired_on: dates.get(row.cert_id) ?? row.acquired_on,
          })),
        ];
      });
      queryClient.setQueryData(wishlistKey, (ids) => ids?.filter((id) => !dates.has(id)));
    },
    // 일부만 저장되고 실패했을 수도 있으니, 실패해도 서버의 값을 다시 받는다
    onSettled: refresh,
  });

  const deleteCredential = useMutation({
    mutationFn: async (certId: string) => {
      const { error } = await client()
        .from("user_credentials")
        .delete()
        .eq("user_id", userId())
        .eq("cert_id", certId);
      if (error) throw new Error(error.message);
    },
    onMutate: async (certId) => {
      await queryClient.cancelQueries({ queryKey: credentialsKey });
      const previous = queryClient.getQueryData(credentialsKey);
      queryClient.setQueryData(credentialsKey, (rows) =>
        rows?.filter((row) => row.cert_id !== certId),
      );
      return { previous };
    },
    onError: (_error, _certId, context) => {
      if (context?.previous) queryClient.setQueryData(credentialsKey, context.previous);
    },
    onSettled: refresh,
  });

  const wishlistMutation = ["me", id, "set-wishlisted"];
  // 연달아 누르는 중이면 마지막 것이 끝난 뒤에만 새로 받는다 (중간에 받으면 별이 깜빡인다)
  const refreshWishes = () => {
    if (queryClient.isMutating({ mutationKey: wishlistMutation }) === 1) refresh();
  };
  const setWishlisted = useMutation({
    mutationKey: wishlistMutation,
    mutationFn: async (input: { certId: string; on: boolean }) => {
      const supabase = client();
      const { error } = input.on
        ? await supabase
            .from("user_wishlist")
            .upsert(
              { user_id: userId(), cert_id: input.certId },
              { onConflict: "user_id,cert_id", ignoreDuplicates: true },
            )
        : await supabase
            .from("user_wishlist")
            .delete()
            .eq("user_id", userId())
            .eq("cert_id", input.certId);
      if (error) throw new Error(error.message);
    },
    onMutate: async ({ certId, on }) => {
      await queryClient.cancelQueries({ queryKey: wishlistKey });
      queryClient.setQueryData(wishlistKey, (ids) => ids && withWish(ids, certId, on));
    },
    // 그 사이 다른 자격을 또 눌렀을 수 있으니, 전체를 옛 값으로 덮지 않고 이 자격만 되돌린다
    onError: (_error, { certId, on }) => {
      queryClient.setQueryData(wishlistKey, (ids) => ids && withWish(ids, certId, !on));
    },
    onSettled: refreshWishes,
  });

  // 여러 자격을 요청 하나로 담는다 (지니's plan의 캠프). 이미 담은 것은 자리를 지킨다
  const addWishes = useMutation({
    mutationKey: wishlistMutation,
    mutationFn: async (certIds: readonly string[]) => {
      const { error } = await client()
        .from("user_wishlist")
        .upsert(
          certIds.map((certId) => ({ user_id: userId(), cert_id: certId })),
          { onConflict: "user_id,cert_id", ignoreDuplicates: true },
        );
      if (error) throw new Error(error.message);
    },
    onMutate: async (certIds) => {
      await queryClient.cancelQueries({ queryKey: wishlistKey });
      const before = queryClient.getQueryData(wishlistKey) ?? [];
      const added = certIds.filter((certId) => !before.includes(certId));
      queryClient.setQueryData(wishlistKey, (ids) => ids && [...ids, ...added]);
      return { added };
    },
    onError: (_error, _certIds, context) => {
      queryClient.setQueryData(wishlistKey, (ids) =>
        ids?.filter((certId) => !context?.added.includes(certId)),
      );
    },
    onSettled: refreshWishes,
  });

  const saveDisplayName = useMutation({
    mutationFn: async ({
      displayName,
      showLeaderboardName,
    }: {
      displayName: string;
      showLeaderboardName: boolean;
    }) => {
      const { error } = await client()
        .from("profiles")
        .upsert(
          {
            id: userId(),
            display_name: displayName.trim() || null,
            leaderboard_show_name: showLeaderboardName,
          },
          { onConflict: "id" },
        );
      if (error) throw new Error(error.message);
    },
    onSuccess: (_result, { displayName, showLeaderboardName }) => {
      queryClient.setQueryData(profileQuery(id).queryKey, {
        display_name: displayName.trim() || null,
        leaderboard_show_name: showLeaderboardName,
      });
      refresh();
    },
  });

  return { saveCredentials, deleteCredential, setWishlisted, addWishes, saveDisplayName };
}
