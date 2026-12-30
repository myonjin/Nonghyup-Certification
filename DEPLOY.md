# 승진퀘스트: Supabase + Vercel 배포

The browser client defaults to the owner's Supabase project (`src/lib/supabase.ts`), so the
Lovable preview and Vercel use the same backend with no env vars. Follow these steps to create
the tables and turn on the schedule pipeline.

## 1. Supabase

1. Open the Supabase project (or create one and set the `VITE_SUPABASE_*` overrides).
2. Run the migrations in `supabase/migrations/` in file-name order:
   - Supabase CLI: `supabase link --project-ref <ref>` then `supabase db push`, or
   - paste each file into the SQL editor and run it.
3. Authentication → Sign In / Providers: keep **Email** enabled.
4. Authentication → URL Configuration: set **Site URL** to your Vercel URL and add every
   origin people sign up from to **Redirect URLs** (the Vercel URL, the Lovable preview URL),
   each as `https://<origin>/**`.
5. Make yourself an admin after signing up in the app once (SQL editor):

   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = 'you@example.com';
   ```

## 2. Vercel

1. Import the Git repository. `vercel.json` already sets the build command
   (`NITRO_PRESET=vercel bun run build`), the function region (Seoul, `icn1`, next to the
   users and the Supabase project) and the daily cron.
2. Add the environment variables listed in `.env.example` (Production and Preview).
   `VITE_*` values are baked in at build time, so redeploy after changing them.
3. Deploy. The cron `0 21 * * *` (UTC) calls `/api/public/cron/ingest` every day at 06:00 KST
   with `Authorization: Bearer $CRON_SECRET`.

Run the job by hand:

```sh
curl -H "Authorization: Bearer $CRON_SECRET" https://<your-domain>/api/public/cron/ingest
```

## 3. How schedules become public

```text
official source ──adapter──▶ stage_schedule_revision() ──▶ pending
admin manual entry ───────────────────────────────────────▶ pending
pending ──admin approves──▶ approved (public)   previous approved ──▶ superseded
pending ──admin rejects───▶ rejected
```

- Adapters live in `src/lib/ingest/` and hold their source URLs as constants; hosts must be in
  `OFFICIAL_HOSTS`. Nothing in a request or the database can change what is fetched.
- Staging is idempotent: identical content only refreshes the "checked at" time.
- Visitors can read only `approved` rows (row-level security).
- Certifications without an adapter are entered by an admin at `/admin` and go through the same review.

## 4. Regenerating the catalog seed

After editing `src/lib/catalog.ts`: `bun scripts/gen-cert-seed.ts`, then add a new migration
that re-runs the generated upsert.

### 운영 중인 수집 경로
Vercel에 서비스 역할 키가 없으면 Cron은 동일한 CRON_SECRET으로 서울 Supabase의 collect-schedules Edge Function을 호출합니다. 함수는 토큰의 SHA-256 해시를 확인한 후 런타임이 제공하는 프로젝트 자격 증명으로 검토 대기 자료만 수집합니다. DATA_GO_KR_SERVICE_KEY는 Vercel 또는 함수 환경에 설정할 수 있습니다. CRON_SECRET을 교체할 때는 함수 소스를 다시 번들링하면서 SCHEDULE_CRON_DIGEST에 새 토큰의 SHA-256 hex 값을 주입하고 재배포하세요.
