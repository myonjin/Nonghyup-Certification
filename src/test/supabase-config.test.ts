import { describe, expect, it } from "vitest";
import { DEFAULT_SUPABASE_PUBLISHABLE_KEY, DEFAULT_SUPABASE_URL, resolveSupabaseConfig } from "@/lib/supabase";

describe("Supabase browser configuration", () => {
  it("defaults to the owner's project so preview and Vercel share a backend", () => {
    expect(resolveSupabaseConfig({})).toEqual({
      url: "https://lqabrqqkuelgxdwihogx.supabase.co",
      key: "sb_publishable__qsafnCn5dsXfG89TCmXeA_W5tbS2cR",
    });
  });

  it("lets env vars override the URL and key", () => {
    expect(
      resolveSupabaseConfig({ VITE_SUPABASE_URL: "https://other.supabase.co/", VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_other" }),
    ).toEqual({ url: "https://other.supabase.co", key: "sb_publishable_other" });
    expect(resolveSupabaseConfig({ VITE_SUPABASE_ANON_KEY: "anon" })).toEqual({ url: DEFAULT_SUPABASE_URL, key: "anon" });
    expect(resolveSupabaseConfig({ VITE_SUPABASE_URL: "  " })?.key).toBe(DEFAULT_SUPABASE_PUBLISHABLE_KEY);
  });

  it("turns the backend off for an unusable override instead of guessing", () => {
    expect(resolveSupabaseConfig({ VITE_SUPABASE_URL: "http://insecure.example" })).toBeNull();
    expect(resolveSupabaseConfig({ VITE_SUPABASE_URL: "not a url" })).toBeNull();
  });

  it("never ships a secret key as the default", () => {
    expect(DEFAULT_SUPABASE_PUBLISHABLE_KEY.startsWith("sb_publishable_")).toBe(true);
  });
});
