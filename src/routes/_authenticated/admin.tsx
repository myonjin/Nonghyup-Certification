import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Check, CheckCheck, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { BackLink } from "@/components/BackLink";
import { PageHeader } from "@/components/PageHeader";
import { ProgressBar } from "@/components/ProgressBar";
import { Sheet } from "@/components/Sheet";
import { Loading, RowBones } from "@/components/Skeletons";
import { Button } from "@/components/ui/button";
import {
  approveRevision,
  approveRevisions,
  diffRevision,
  fetchReviewQueue,
  fetchRuns,
  needsRecheck,
  registerManualSchedule,
  rejectRevision,
  type ManualScheduleInput,
  type ReviewItem,
} from "@/lib/admin-schedule";
import { useAuth } from "@/lib/auth";
import { TIERS, getCert } from "@/lib/catalog";
import { friendlyError } from "@/lib/friendly-error";
import { defaultScheduleYear, formatKstDateTime } from "@/lib/kst";
import { formatPoints } from "@/lib/level";
import { CALENDAR_CERTS } from "@/lib/schedule";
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
  "min-h-12 w-full min-w-0 rounded-xl bg-muted px-3 text-base font-normal outline-none focus:ring-2 focus:ring-ring";
const labelClass = "grid min-w-0 gap-1.5 text-sm font-semibold";

function AdminPage() {
  const isAdmin = useIsAdmin();
  const { user } = useAuth();

  const back = <BackLink to="/me" replace label="내 정보로" />;

  if (isAdmin === null) {
    return (
      <main>
        <PageHeader title="일정 관리" back={back} />
        <Loading label="관리자 권한" className="px-4">
          <RowBones rows={3} />
        </Loading>
      </main>
    );
  }
  if (!isAdmin || !user) {
    return (
      <main>
        <PageHeader title="일정 관리" back={back} />
        <div className="mx-4 rounded-2xl bg-card p-5">
          <p className="text-15 text-muted-foreground">
            관리자 권한이 있는 계정만 사용할 수 있어요.
          </p>
          <Button asChild size="touch" variant="secondary" className="mt-4 w-full">
            <Link to="/me">내 정보로 돌아가기</Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main>
      <PageHeader title="일정 관리" description="승인한 일정만 달력에 공개돼요" back={back} />
      {/* PC: 왼쪽에 검토할 일정, 오른쪽에 직접 등록과 수집 기록 */}
      <div className="pc:grid pc:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] pc:items-start pc:*:first:mt-0">
        <ReviewQueue />
        <div className="pc:*:first:mt-0">
          <ManualForm userId={user.id} />
          <Runs />
        </div>
      </div>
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
  // 처리한 일정은 목록을 새로 받기 전에 먼저 뺀다. 남아 있으면 또 누르게 된다
  const settle = (ids: readonly string[]) => {
    queryClient.setQueriesData<ReviewItem[]>({ queryKey: ["admin", "review-queue"] }, (list) =>
      list?.filter(({ pending }) => !ids.includes(pending.id)),
    );
    void queryClient.invalidateQueries({ queryKey: ["admin"] });
    void queryClient.invalidateQueries({ queryKey: ["schedule"] });
  };
  const approve = useMutation({
    mutationFn: approveRevision,
    onSuccess: (_, id) => {
      toast.success("승인했어요. 달력에 공개돼요.");
      settle([id]);
    },
    onError: (e) => toast.error(friendlyError(e, `승인하지 못했어요. ${e.message}`)),
  });
  const reject = useMutation({
    mutationFn: rejectRevision,
    onSuccess: (_, { id }) => {
      toast.success("반려했어요.");
      settle([id]);
    },
    onError: (e) => toast.error(friendlyError(e, `반려하지 못했어요. ${e.message}`)),
  });
  const [confirming, setConfirming] = useState(false);
  // 창이 내려가는 동안에도 진행 막대가 그대로 보이도록, 끝났을 때가 아니라 다음에 창을 열 때 비운다
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const approveAll = useMutation({
    mutationFn: (targets: ReviewItem[]) => {
      const total = targets.length;
      setProgress({ done: 0, total });
      return approveRevisions(
        targets.map(({ pending }) => pending.id),
        (done) => setProgress({ done, total }),
      );
    },
    onSuccess: ({ approved, failed, error }) => {
      setConfirming(false);
      settle(approved);
      if (!failed) toast.success(`${approved.length}건을 승인했어요. 달력에 공개돼요.`);
      else if (approved.length)
        toast.error(
          `${approved.length}건은 승인했고 ${failed}건은 하지 못했어요. 못 한 일정은 목록에 남아 있어요.`,
        );
      else toast.error(friendlyError(error, "승인하지 못했어요. 잠시 후 다시 눌러 주세요."));
    },
  });
  const items = queue.data ?? [];
  const busy = approve.isPending || reject.isPending || approveAll.isPending;

  return (
    <section className="px-4" aria-labelledby="queue-heading">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 px-1">
        <h2 id="queue-heading" className="text-lg font-extrabold tracking-tight">
          검토 대기 <span className="text-muted-foreground tabular-nums">{items.length}</span>
        </h2>
        {items.length > 1 ? (
          <Button
            variant="secondary"
            className="font-bold"
            disabled={busy}
            pending={approveAll.isPending}
            onClick={() => {
              setProgress(null);
              setConfirming(true);
            }}
          >
            <CheckCheck aria-hidden="true" />
            모두 승인
          </Button>
        ) : null}
      </div>
      <ApproveAllSheet
        open={confirming}
        onClose={() => setConfirming(false)}
        items={items}
        year={year}
        progress={progress}
        onApprove={(targets) => approveAll.mutate(targets)}
      />
      <label className={cn(labelClass, "mt-3 px-1")}>
        검토 연도
        <select
          className={cn(fieldClass, "bg-card")}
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
        <Loading label="검토 목록" className="mt-3">
          <RowBones rows={2} />
        </Loading>
      ) : queue.isLoadingError ? (
        <p className="mt-3 rounded-2xl bg-card p-5 text-15 text-destructive">
          검토 목록을 불러오지 못했어요.
        </p>
      ) : items.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-card p-5 text-15 text-muted-foreground">
          검토할 일정이 없어요.
        </p>
      ) : (
        <ul className="mt-3 grid gap-3">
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

/**
 * 모두 승인하기 전에 무엇이 공개되는지 보여 준다. 공식 공고와 맞춰 보지 않은 일정이 섞여 있으면 그것만 빼고 승인할 수 있다.
 * 승인하는 동안에는 진행 막대를 보인다. 창을 닫아도 승인은 이어진다.
 */
function ApproveAllSheet({
  open,
  onClose,
  items,
  year,
  progress,
  onApprove,
}: {
  open: boolean;
  onClose: () => void;
  items: ReviewItem[];
  year: number | null;
  progress: { done: number; total: number } | null;
  onApprove: (targets: ReviewItem[]) => void;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  const checked = items.filter(({ pending }) => !needsRecheck(pending));
  const unchecked = items.filter(({ pending }) => needsRecheck(pending));
  const changes = (list: ReviewItem[]) => list.filter(({ current }) => current).length;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        progress
          ? "승인하고 있어요"
          : `${year === null ? "" : `${year}년 `}${items.length}건을 승인할까요?`
      }
      description={
        progress
          ? "끝날 때까지 앱을 닫지 말아 주세요."
          : "승인하면 바로 모든 사람의 달력에 보여요. 한꺼번에 되돌릴 수는 없어요."
      }
      hideClose
      initialFocus={cancel}
    >
      {progress ? (
        <div role="status" className="mt-5 px-1 pb-2">
          <ProgressBar
            label="승인 진행"
            value={(progress.done / progress.total) * 100}
            valueText={`${progress.total}건 중 ${progress.done}건`}
          />
          <p className="mt-2 text-sm font-semibold tabular-nums">
            {progress.total}건 중 {progress.done}건
          </p>
        </div>
      ) : (
        <>
          <dl className="mt-4 divide-y rounded-2xl bg-muted px-4 text-15">
            <CountRow label="새로 보이는 일정" count={items.length - changes(items)} />
            <CountRow label="공개된 날짜가 바뀌는 일정" count={changes(items)} />
          </dl>
          {unchecked.length ? (
            <p className="mt-2 rounded-2xl bg-brand-gold-soft px-4 py-3 text-sm leading-relaxed text-brand-gold-ink">
              {checked.length ? (
                <>
                  <strong>재확인 필요 {unchecked.length}건</strong>이 섞여 있어요.
                </>
              ) : (
                <strong>모두 재확인이 필요한 일정이에요.</strong>
              )}{" "}
              공식 공고와 아직 맞춰 보지 않았어요.
              {changes(unchecked)
                ? ` 그중 ${changes(unchecked)}건은 지금 공개된 날짜를 바꿔요.`
                : ""}
            </p>
          ) : null}
          <div className="mt-5 grid gap-2">
            {unchecked.length && checked.length ? (
              <Button type="button" size="touch" onClick={() => onApprove(checked)}>
                재확인 필요 빼고 {checked.length}건 승인
              </Button>
            ) : null}
            <Button
              type="button"
              size="touch"
              variant={unchecked.length ? "secondary" : "default"}
              onClick={() => onApprove(items)}
            >
              {items.length}건 모두 승인
            </Button>
            <Button
              ref={cancel}
              type="button"
              size="touch"
              variant="ghost"
              className="bg-muted"
              onClick={onClose}
            >
              취소
            </Button>
          </div>
        </>
      )}
    </Sheet>
  );
}

function CountRow({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <dt>{label}</dt>
      <dd className="shrink-0 font-bold tabular-nums">{count}건</dd>
    </div>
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
    <li className="rounded-2xl bg-card p-4">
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
      <p className="mt-2 text-17 leading-snug font-bold">
        {getCert(pending.cert_id)?.name ?? pending.cert_id} · {pending.year}년
      </p>
      {pending.review_note ? (
        <p
          className={cn(
            "mt-2 rounded-xl px-3 py-2 text-sm wrap-anywhere",
            needsRecheck(pending)
              ? "bg-brand-gold-soft text-brand-gold-ink"
              : "bg-muted text-muted-foreground",
          )}
        >
          {pending.review_note}
        </p>
      ) : null}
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
      <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
        <a
          href={pending.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="press inline-flex min-h-11 items-center gap-1 font-semibold text-primary"
        >
          출처 열기
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
        <span>확인 {formatKstDateTime(pending.source_checked_at)}</span>
      </p>
      <label className={cn(labelClass, "mt-2")}>
        반려 사유(선택)
        <input
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
          className={fieldClass}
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
      toast.success("검토 대기에 등록했어요. 승인하면 공개돼요.");
      setForm(EMPTY_FORM());
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (e) => toast.error(friendlyError(e, `등록하지 못했어요. ${e.message}`)),
  });
  const dateField = (
    label: string,
    key: "regStart" | "regEnd" | "examStart" | "examEnd" | "resultDate",
  ) => (
    <label className={labelClass}>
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
    <section className="mt-7 px-4" aria-labelledby="manual-heading">
      <h2 id="manual-heading" className="px-1 text-lg font-extrabold tracking-tight">
        수동 등록
      </h2>
      <p className="mt-0.5 px-1 text-sm text-muted-foreground">
        공식 공고에서 확인한 날짜만 적어 주세요. 출처 주소는 기록용이고 서버가 접속하지 않아요.
      </p>
      <form
        className="mt-3 grid gap-4 rounded-2xl bg-card p-4"
        onSubmit={(e) => {
          e.preventDefault();
          register.mutate(form);
        }}
      >
        <label className={labelClass}>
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
                {CALENDAR_CERTS.filter((c) => c.points === tier).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className={labelClass}>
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
          <label className={labelClass}>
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
        <label className={labelClass}>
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
        <Button type="submit" size="touch" pending={register.isPending}>
          검토 대기에 등록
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
    <section className="mt-7 px-4" aria-labelledby="runs-heading">
      <h2 id="runs-heading" className="px-1 text-lg font-extrabold tracking-tight">
        자동 수집 기록
      </h2>
      {runs.isError ? (
        <p className="mt-3 rounded-2xl bg-card p-5 text-15 text-destructive">
          기록을 불러오지 못했어요.
        </p>
      ) : rows.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-card p-5 text-15 text-muted-foreground">
          아직 실행 기록이 없어요. 매일 오전 6시(한국 시간)에 공식 출처를 확인해요.
        </p>
      ) : (
        <ul className="mt-3 divide-y rounded-2xl bg-card">
          {rows.map((run) => (
            <li key={run.id} className="p-4">
              <p className="flex flex-wrap items-center gap-2 text-base font-semibold">
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-sm font-bold",
                    run.status === "error"
                      ? "bg-destructive-weak text-destructive"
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
