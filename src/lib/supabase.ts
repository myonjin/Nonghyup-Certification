import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// The app talks to the owner's own Supabase project with the public publishable key;
// row-level security decides what each visitor can read or write. When the configuration
// is unusable every caller gets null and the app shows its public catalog and empty states.
// Defaults point at the owner's Supabase project so the Lovable preview and Vercel share one
// backend. Both values are public (the publishable key is meant for browsers; row-level
// security protects the data). Set the env vars to point a deployment at another project.
export const DEFAULT_SUPABASE_URL = "https://lqabrqqkuelgxdwihogx.supabase.co";
export const DEFAULT_SUPABASE_PUBLISHABLE_KEY = "sb_publishable__qsafnCn5dsXfG89TCmXeA_W5tbS2cR";

let browserClient: SupabaseClient | undefined;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

// Env overrides win; an override that is not a usable https URL turns the backend off
// instead of silently falling back to the default project.
export function resolveSupabaseConfig(env: Record<string, unknown>): { url: string; key: string } | null {
  const url = text(env["VITE_SUPABASE_URL"]) || DEFAULT_SUPABASE_URL;
  const key =
    text(env["VITE_SUPABASE_PUBLISHABLE_KEY"]) || text(env["VITE_SUPABASE_ANON_KEY"]) || DEFAULT_SUPABASE_PUBLISHABLE_KEY;
  if (!/^https:\/\/[^\s/]+$/.test(url.replace(/\/+$/, "")) || !key) return null;
  return { url: url.replace(/\/+$/, ""), key };
}

function readConfig(): { url: string; key: string } | null {
  return resolveSupabaseConfig(import.meta.env);
}

/** 데이터 서버의 주소. 화면이 뜨기 전에 미리 연결해 두는 데 쓴다. */
export function supabaseOrigin(): string | null {
  return readConfig()?.url ?? null;
}

/** 로그인 서버가 공개하는 설정을 읽는다 (어떤 로그인 방법이 켜져 있는지). */
export async function fetchAuthSettings(): Promise<unknown> {
  const config = readConfig();
  if (!config) return null;
  const response = await fetch(`${config.url}/auth/v1/settings`, { headers: { apikey: config.key } });
  if (!response.ok) throw new Error(`auth settings ${response.status}`);
  return response.json();
}

export function isSupabaseConfigured(): boolean {
  return readConfig() !== null;
}

export function getSupabase(): SupabaseClient | null {
  const config = readConfig();
  if (!config) return null;
  if (typeof window === "undefined") {
    // Server render: anonymous, stateless, one client per call.
    return createClient(config.url, config.key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  browserClient ??= createClient(config.url, config.key);
  return browserClient;
}
