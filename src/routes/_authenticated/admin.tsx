import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, ExternalLink, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import {
  approveRevision,
  diffRevision,
  fetchReviewQueue,
  fetchRuns,
  registerManualSchedule,
  rejectRevision,
  type ManualScheduleInput,
  type ReviewItem,
} from "@/lib/admin-schedule";
import { useAuth } from "@/lib/auth";
import { CATALOG, TIERS, getCert } from "@/lib/catalog";
import { defaultScheduleYear, formatKstDateTime } from "@/lib/kst";
import { formatPoints } from "@/lib/level";
import { pageHead } from "@/lib/seo";
import { useIsAdmin } from "@/lib/user-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      ...pageHead("일정 관리", "수집된 시험 일정을 검토하고 승인합니다.").meta,
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

const fieldClass =
  "h-12 w-full rounded-xl border border-input bg-background px-3 text-base font-normal outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

function AdminPage() {
  const isAdmin = useIsAdmin();
  const { user } = useAuth();

  if (!isAdmin || !user) {
    return (
      <main>
        <PageHeader title="일정 관리" />
        <div className="mx-5 rounded-2xl border border-dashed border-border p-5">
          <p className="text-base text-muted-foreground">
            관리자 권한이 있는 계정만 사용할 수 있습니다.
          </p>
          <Button asChild size="touch" variant="outline" className="mt-4 w-full">
            <Link to="/me">내정보로 돌아가기</Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="pb-8">
      <PageHeader title="일정 관리" description="승인한 일정만 달력에 공개됩니다" />
      <ReviewQueue />
      <ManualForm userId={user.id} />
      <Runs />
    </main>
  );
}

function ReviewQueue() {
  const queryClient = useQueryClient();
  const [year, setYear] = useState<number | null>(() => defaultScheduleYear());
  const currentYear = defaultScheduleYear();
  const queue = useQuery({
    queryKey: ["admin", "review-queue", year],
    queryFn: () => fetchReviewQueue(year),
  });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin"] });
    void queryClient.invalidateQueries({ queryKey: ["schedule"] });
  };
  const approve = useMutation({
    mutationFn: approveRevision,
    onSuccess: () => {
      toast.success("승인했습니다. 달력에 공개됩니다.");
      refresh();
    },
    onError: (e) => toast.error(`승인하지 못했습니다. ${e.message}`),
  });
  const reject = useMutation({
    mutationFn: rejectRevision,
    onSuccess: () => {
      toast.success("반려했습니다.");
      refresh();
    },
    onError: (e) => toast.error(`반려하지 못했습니다. ${e.message}`),
  });
  const items = queue.data ?? [];
  const busy = approve.isPending || reject.isPending;

  return (
    <section className="px-5" aria-labelledby="queue-heading">
      <h2 id="queue-heading" className="text-xl font-bold">
        검토 대기 <span className="text-muted-foreground tabular-nums">{items.length}</span>
      </h2>
      <label className="mt-3 grid gap-1 text-sm font-semibold">
        검토 연도
        <select
          className={fieldClass}
          value={year ?? ""}
          onChange={(e) => setYear(e.target.value ? Number(e.target.value) : null)}
        >
          {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
            <option key={y} value={y}>
              {y}년
            </option>
          ))}
          <option value="">전체 연도</option>
        </select>
      </label>
      {queue.isPending ? (
        <p className="mt-3 text-base text-muted-foreground">불러오는 중…</p>
      ) : queue.isError ? (
        <p className="mt-3 rounded-2xl bg-muted p-4 text-base text-destructive">
          검토 목록을 불러오지 못했습니다.
        </p>
      ) : items.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-border p-5 text-base text-muted-foreground">
          검토할 일정이 없습니다.
        </p>
      ) : (
        <ul className="mt-3 grid gap-4">
          {items.map((item) => (
            <ReviewCard
              key={item.pending.id}
              item={item}
              busy={busy}
              onApprove={() => approve.mutate(item.pending.id)}
              onReject={(note) => reject.mutate({ id: item.pending.id, note })}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function ReviewCard({
  item,
  busy,
  onApprove,
  onReject,
}: {
  item: ReviewItem;
  busy: boolean;
  onApprove: () => void;
  onReject: (note: string) => void;
}) {
  const { pending, current } = item;
  const [note, setNote] = useState("");
  const lines = diffRevision(current, pending);
  return (
    <li className="rounded-2xl border border-border p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            "rounded-full px-2.5 py-1 text-sm font-bold",
            current ? "bg-brand-gold-soft text-brand-gold-ink" : "bg-accent text-accent-foreground",
          )}
        >
          {current ? "변경" : "신규"}
        </span>
        <span className="rounded-full bg-muted px-2.5 py-1 text-sm font-semibold text-muted-foreground">
          {pending.origin === "manual" ? "수동 등록" : `자동 수집 · ${pending.adapter_id ?? ""}`}
        </span>
      </div>
      <p className="mt-2 text-[1.0625rem] leading-snug font-semibold">
        {getCert(pending.cert_id)?.name ?? pending.cert_id} · {pending.year}년
      </p>
      {pending.review_note && (
        <p className="mt-2 break-all rounded-lg bg-brand-gold-soft p-2 text-sm text-brand-gold-ink">
          {pending.review_note}
        </p>
      )}
      <table className="mt-3 w-full table-fixed border-collapse text-sm">
        <thead>
          <tr className="text-left text-muted-foreground">
            <th scope="col" className="w-[26%] py-1 font-semibold">
              항목
            </th>
            <th scope="col" className="py-1 font-semibold">
              기존
            </th>
            <th scope="col" className="py-1 font-semibold">
              새 값
            </th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr
              key={line.label}
              className={cn(
                "border-t border-border align-top",
                line.changed && "bg-brand-gold-soft",
              )}
            >
              <th scope="row" className="py-1.5 pr-1 text-left font-semibold">
                {line.label}
              </th>
              <td
                className={cn("py-1.5 pr-1 break-all tabular-nums", line.changed && "line-through")}
              >
                {line.before ?? "—"}
              </td>
              <td className={cn("py-1.5 break-all tabular-nums", line.changed && "font-bold")}>
                {line.after ?? "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        <a
          href={pending.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-2"
        >
          출처 열기
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
        <span>확인 {formatKstDateTime(pending.source_checked_at)}</span>
      </p>
      <label className="mt-3 grid gap-1 text-sm font-semibold">
        반려 사유(선택)
        <input
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
          className={cn(fieldClass, "h-11")}
        />
      </label>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="outline" size="touch" disabled={busy} onClick={() => onReject(note)}>
          <X aria-hidden="true" />
          반려
        </Button>
        <Button size="touch" disabled={busy} onClick={onApprove}>
          <Check aria-hidden="true" />
          승인
        </Button>
      </div>
    </li>
  );
}

const EMPTY_FORM = (): ManualScheduleInput => ({
  certId: "",
  year: defaultScheduleYear(),
  roundLabel: "",
  regStart: "",
  regEnd: "",
  examStart: "",
  examEnd: "",
  resultDate: "",
  sourceUrl: "",
});

function ManualForm({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ManualScheduleInput>(EMPTY_FORM);
  const set = (patch: Partial<ManualScheduleInput>) => setForm((prev) => ({ ...prev, ...patch }));
  const register = useMutation({
    mutationFn: (input: ManualScheduleInput) => registerManualSchedule(input, userId),
    onSuccess: () => {
      toast.success("검토 대기에 등록했습니다. 승인하면 공개됩니다.");
      setForm(EMPTY_FORM());
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (e) => toast.error(e.message),
  });
  const dateField = (
    label: string,
    key: "regStart" | "regEnd" | "examStart" | "examEnd" | "resultDate",
  ) => (
    <label className="grid gap-1.5 text-base font-semibold">
      {label}
      <input
        type="date"
        value={form[key]}
        onChange={(e) => set({ [key]: e.target.value })}
        className={fieldClass}
      />
    </label>
  );

  return (
    <section className="mt-8 px-5" aria-labelledby="manual-heading">
      <h2 id="manual-heading" className="text-xl font-bold">
        수동 등록
      </h2>
      <p className="mt-1 text-base text-muted-foreground">
        공식 공고에서 확인한 날짜만 입력하세요. 출처 주소는 기록용이며 서버가 접속하지 않습니다.
      </p>
      <form
        className="mt-3 grid gap-4 rounded-2xl border border-border p-4"
        onSubmit={(e) => {
          e.preventDefault();
          register.mutate(form);
        }}
      >
        <label className="grid gap-1.5 text-base font-semibold">
          자격
          <select
            value={form.certId}
            onChange={(e) => set({ certId: e.target.value })}
            className={fieldClass}
            required
          >
            <option value="">선택하세요</option>
            {TIERS.map((tier) => (
              <optgroup key={tier} label={`${formatPoints(tier)}점`}>
                {CATALOG.filter((c) => c.points === tier).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1.5 text-base font-semibold">
            연도
            <input
              type="number"
              inputMode="numeric"
              min={2000}
              max={2100}
              value={String(form.year)}
              onChange={(e) => set({ year: e.target.value })}
              className={fieldClass}
              required
            />
          </label>
          <label className="grid gap-1.5 text-base font-semibold">
            회차
            <input
              value={form.roundLabel}
              maxLength={120}
              placeholder="예: 제1회 필기"
              onChange={(e) => set({ roundLabel: e.target.value })}
              className={fieldClass}
            />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {dateField("접수 시작", "regStart")}
          {dateField("접수 마감", "regEnd")}
          {dateField("시험 시작", "examStart")}
          {dateField("시험 종료", "examEnd")}
        </div>
        {dateField("합격자 발표", "resultDate")}
        <label className="grid gap-1.5 text-base font-semibold">
          출처 주소
          <input
            type="url"
            inputMode="url"
            value={form.sourceUrl}
            placeholder="https://"
            maxLength={500}
            onChange={(e) => set({ sourceUrl: e.target.value })}
            className={fieldClass}
            required
          />
        </label>
        <Button type="submit" size="touch" disabled={register.isPending}>
          {register.isPending ? "등록 중…" : "검토 대기에 등록"}
        </Button>
      </form>
    </section>
  );
}

function Runs() {
  const runs = useQuery({ queryKey: ["admin", "runs"], queryFn: fetchRuns });
  const rows = runs.data ?? [];
  const label: Record<string, string> = {
    ok: "정상",
    skipped: "건너뜀",
    error: "오류",
    running: "진행 중",
  };
  return (
    <section className="mt-8 px-5" aria-labelledby="runs-heading">
      <h2 id="runs-heading" className="text-xl font-bold">
        자동 수집 기록
      </h2>
      {runs.isError ? (
        <p className="mt-3 rounded-2xl bg-muted p-4 text-base text-destructive">
          기록을 불러오지 못했습니다.
        </p>
      ) : rows.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-border p-5 text-base text-muted-foreground">
          아직 실행 기록이 없습니다. 매일 오전 6시(한국 시간)에 공식 출처를 확인합니다.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-border rounded-2xl border border-border">
          {rows.map((run) => (
            <li key={run.id} className="p-4">
              <p className="flex flex-wrap items-center gap-2 text-base font-semibold">
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-sm font-bold",
                    run.status === "error"
                      ? "bg-muted text-destructive"
                      : "bg-accent text-accent-foreground",
                  )}
                >
                  {label[run.status] ?? run.status}
                </span>
                {run.adapter_id}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {formatKstDateTime(run.started_at)} · 읽음 {run.fetched_count} · 새로 대기{" "}
                {run.staged_count} · 변동 없음 {run.unchanged_count}
              </p>
              {run.message ? (
                <p className="mt-1 text-sm break-words text-muted-foreground">{run.message}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
