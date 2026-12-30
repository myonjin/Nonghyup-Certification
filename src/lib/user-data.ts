import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./auth";
import { getSupabase } from "./supabase";

export type CredentialRow = { cert_id: string; acquired_on: string | null };

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error("서버 연결이 설정되지 않았습니다.");
  return supabase;
}

// Signed-out visitors and brand-new accounts both get an empty list, so levels start at zero.
export function useCredentials() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["me", user?.id ?? null, "credentials"],
    enabled: !!user,
    queryFn: async (): Promise<CredentialRow[]> => {
      const { data, error } = await client()
        .from("user_credentials")
        .select("cert_id, acquired_on")
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as CredentialRow[];
    },
  });
}

export function useWishlist() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["me", user?.id ?? null, "wishlist"],
    enabled: !!user,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await client()
        .from("user_wishlist")
        .select("cert_id, created_at")
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      return ((data ?? []) as { cert_id: string }[]).map((row) => row.cert_id);
    },
  });
}

export function useProfile() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["me", user?.id ?? null, "profile"],
    enabled: !!user,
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
}

export function useIsAdmin(): boolean {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["me", user?.id ?? null, "is-admin"],
    enabled: !!user,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await client().from("user_roles").select("role").eq("role", "admin");
      if (error) return false;
      return (data ?? []).length > 0;
    },
  });
  return query.data === true;
}

export function useUserMutations() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["me", user?.id ?? null] });
  const userId = () => {
    if (!user) throw new Error("로그인이 필요합니다.");
    return user.id;
  };

  const saveCredential = useMutation({
    mutationFn: async ({ certId, acquiredOn }: { certId: string; acquiredOn: string | null }) => {
      const supabase = client();
      const { error } = await supabase
        .from("user_credentials")
        .upsert(
          { user_id: userId(), cert_id: certId, acquired_on: acquiredOn },
          { onConflict: "user_id,cert_id", ignoreDuplicates: !acquiredOn },
        );
      if (error) throw new Error(error.message);
      // An acquired certification is a finished quest.
      await supabase.from("user_wishlist").delete().eq("user_id", userId()).eq("cert_id", certId);
    },
    onSuccess: refresh,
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
    onSuccess: refresh,
  });

  const setWishlisted = useMutation({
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
    onSuccess: refresh,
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
    onSuccess: refresh,
  });

  return { saveCredential, deleteCredential, setWishlisted, saveDisplayName };
}
