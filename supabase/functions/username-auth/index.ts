import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const site = "https://promotion-quest.vercel.app";
const authOptions = { auth: { persistSession: false, autoRefreshToken: false } };

Deno.serve(async (request) => {
  const origin = request.headers.get("origin");
  const allowed = origin === site || /^https:\/\/id-preview--3dc6184c-2ffd-40a1-84c7-94a7b869ac25\.lovable\.app$/.test(origin ?? "");
  const headers = {
    "Access-Control-Allow-Origin": allowed ? origin! : site,
    "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
  const reply = (status: number, data: Record<string, unknown>) => Response.json(data, { status, headers });

  if (!allowed) return reply(403, { code: "forbidden" });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return reply(405, { code: "method" });

  try {
    const raw = await request.text();
    if (raw.length > 1024) return reply(400, { code: "invalid_input" });
    const input = JSON.parse(raw);
    const username = typeof input?.username === "string" ? input.username.trim().toLowerCase() : "";
    const password = input?.password;
    const signup = input?.action === "signup";
    if ((!signup && input?.action !== "signin") || !/^[a-z0-9_]{4,24}$/.test(username) ||
      typeof password !== "string" || password.length === 0 || (signup && password.length < 8) ||
      new TextEncoder().encode(password).length > 72) return reply(400, { code: "invalid_input" });

    const adminKey = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default;
    const publishableKey = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}").default;
    const url = Deno.env.get("SUPABASE_URL");
    if (!adminKey || !publishableKey || !url) return reply(503, { code: "unavailable" });

    const admin = createClient(url, adminKey, authOptions);
    const { data: email, error: aliasError } = await admin.rpc("username_auth_alias", { account_name: username, is_signup: signup });
    if (aliasError) return reply(503, { code: "unavailable" });
    if (!email) return reply(429, { code: "rate_limited" });

    if (signup) {
      const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { username } });
      if (error) {
        const exists = error.code === "email_exists" || error.code === "user_already_exists";
        return reply(exists ? 409 : 400, { code: exists ? "username_exists" : "signup_failed" });
      }
    }

    const client = createClient(url, publishableKey, authOptions);
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error?.status === 429) return reply(429, { code: "rate_limited" });
    if (!data.session) return reply(401, { code: signup ? "account_created" : "invalid_credentials" });
    return reply(200, { access_token: data.session.access_token, refresh_token: data.session.refresh_token });
  } catch {
    return reply(503, { code: "unavailable" });
  }
});
