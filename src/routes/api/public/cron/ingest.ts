import { createFileRoute } from "@tanstack/react-router";
import { isAuthorizedCron } from "@/lib/cron-auth";

// Daily schedule ingestion, called by Vercel Cron (see vercel.json). It takes no input:
// the sources are fixed in code, so a caller can never point it at a URL of their choosing.
export const Route = createFileRoute("/api/public/cron/ingest")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const env = process.env;
        const headers = { "cache-control": "no-store" };
        if (!env["CRON_SECRET"]) {
          return Response.json({ ok: false, error: "not_configured" }, { status: 503, headers });
        }
        if (!isAuthorizedCron(request.headers.get("authorization"), env["CRON_SECRET"])) {
          return Response.json({ ok: false, error: "unauthorized" }, { status: 401, headers });
        }
        try {
          if (!env["SUPABASE_SERVICE_ROLE_KEY"]) {
            const origin = env["SUPABASE_URL"];
            if (!origin) return Response.json({ ok: false }, { status: 503, headers });
            const workerHeaders = new Headers({ authorization: "Bearer " + env["CRON_SECRET"] });
            if (env["DATA_GO_KR_SERVICE_KEY"]) workerHeaders.set("x-data-go-kr-key", env["DATA_GO_KR_SERVICE_KEY"]);
            const run = await fetch(new URL("/functions/v1/collect-schedules", origin), {
              method: "POST", headers: workerHeaders, redirect: "error",
            });
            return new Response(run.body, { status: run.status, headers: { ...headers, "content-type": "application/json" } });
          }
          const { runIngestion } = await import("@/lib/ingest/run.server");
          const adapters = await runIngestion(env);
          return Response.json({ ok: true, adapters }, { headers });
        } catch (error) {
          console.error("[ingest] run failed", error instanceof Error ? error.message : error);
          return Response.json({ ok: false, error: "ingest_failed" }, { status: 500, headers });
        }
      },
    },
  },
});
