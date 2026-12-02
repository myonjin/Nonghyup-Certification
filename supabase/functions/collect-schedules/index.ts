import { runIngestion } from "../../../src/lib/ingest/run.server";

// During deployment, bundle with SCHEDULE_CRON_DIGEST set to the SHA-256
// digest of Vercel's CRON_SECRET. Only the digest travels with this worker.
declare const SCHEDULE_CRON_DIGEST: string;
Deno.serve(async (request) => {
  const auth = request.headers.get("authorization") ?? "";
  if (request.method !== "POST" || !auth.startsWith("Bearer ")) {
    return new Response(null, { status: 401 });
  }
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(auth.slice(7)));
  const digest = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
  if (digest !== SCHEDULE_CRON_DIGEST) return new Response(null, { status: 401 });
  const env = Deno.env.toObject();
  const dataKey = request.headers.get("x-data-go-kr-key");
  if (dataKey) env.DATA_GO_KR_SERVICE_KEY = dataKey;
  const adapters = await runIngestion(env);
  const ok = adapters.every(entry => entry.status !== "error");
  return Response.json({ ok, adapters }, { status: ok ? 200 : 502 });
});
