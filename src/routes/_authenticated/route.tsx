import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { getSupabase } from "@/lib/supabase";

// Signed-in-only pages. The session lives in the browser, so this subtree never renders on
// the server. Data access is still enforced by the database's row-level security, so the saved
// session is enough here: getUser() would add an Auth server round trip to every visit.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = (await getSupabase()?.auth.getSession()) ?? { data: { session: null } };
    if (!data.session) throw redirect({ to: "/auth", search: { next: location.href } });
  },
  component: () => <Outlet />,
});
