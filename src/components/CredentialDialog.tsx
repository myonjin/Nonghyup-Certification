import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import { SearchField } from "@/components/SearchField";
import { Sheet } from "@/components/Sheet";
import { Button } from "@/components/ui/button";
import { useLast } from "@/hooks/use-last";
import { getCert, searchCatalog, type Cert } from "@/lib/catalog";
import { friendlyError } from "@/lib/friendly-error";
import { kstTodayIso } from "@/lib/kst";
import { formatPoints, isEligible } from "@/lib/level";
import { useUserMutations } from "@/lib/user-data";
import { cn } from "@/lib/utils";

export type CredentialDialogState = { mode: "add"; certId?: string };

/** 취득한 자격을 등록하는 창. certId를 주면 그 자격 하나만, 안 주면 목록에서 여러 개를 골라 한 번에 등록한다. */
export function CredentialDialog({
  state,
  ownedIds,
  onClose,
}: {
  state: CredentialDialogState | null;
  ownedIds: string[];
  onClose: () => void;
}) {
  const { saveCredentials } = useUserMutations();
  const { reset } = saveCredentials;
  const shown = useLast(state);
  const [picks, setPicks] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  // 어학은 합격일부터 3년만 인정해서 날짜를 같이 받는다 (자격 → 합격일)
  const [passedOn, setPassedOn] = useState<Record<string, string>>({});
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!state) return;
    setPicks([]);
    setQuery("");
    setPassedOn({});
    if (list.current) list.current.scrollTop = 0;
    reset();
  }, [state, reset]);

  const fixedCert = shown?.certId ? getCert(shown.certId) : undefined;
  const picked = fixedCert ? [fixedCert] : picks.flatMap((id) => getCert(id) ?? []);
  const dated = picked.filter((cert) => cert.category === "어학");
  const inPeriod = (cert: Cert) =>
    isEligible({ cert_id: cert.id, acquired_on: passedOn[cert.id] || null });
  const canSave =
    picked.length > 0 && picked.every(inPeriod) && !(fixedCert && ownedIds.includes(fixedCert.id));

  // 방금 등록한 것도 창이 내려가는 동안에는 목록에 남겨 둔다
  const matches = searchCatalog({ q: query }).filter(
    (cert) => !ownedIds.includes(cert.id) || picks.includes(cert.id),
  );

  const toggle = (certId: string) => {
    setPicks((ids) =>
      ids.includes(certId) ? ids.filter((id) => id !== certId) : [...ids, certId],
    );
    // 키보드를 내려서 아래의 고른 자격과 등록 버튼이 보이게 한다
    input.current?.blur();
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSave || saveCredentials.isPending) return;
    saveCredentials.mutate(
      picked.map((cert) => ({
        certId: cert.id,
        acquiredOn: dated.includes(cert) ? (passedOn[cert.id] ?? null) : null,
      })),
      {
        onSuccess: () => {
          toast.success(
            picked.length > 1 ? `자격 ${picked.length}개를 등록했어요.` : "취득 자격을 등록했어요.",
          );
          onClose();
        },
      },
    );
  };

  return (
    <Sheet
      open={state !== null}
      onClose={onClose}
      title={fixedCert ? "취득 등록" : "취득한 자격 등록"}
      tall={!fixedCert}
    >
      <form onSubmit={submit} className="mt-4 flex flex-1 flex-col">
        {fixedCert ? (
          <div className="flex items-center gap-3 rounded-2xl bg-accent px-4 py-3.5 text-accent-foreground">
            <Check className="size-5 shrink-0" aria-hidden="true" />
            <p className="min-w-0 flex-1 font-bold wrap-anywhere">{fixedCert.name}</p>
            <p className="shrink-0 text-sm font-bold tabular-nums">
              {formatPoints(fixedCert.points)}점
            </p>
          </div>
        ) : (
          <>
            <SearchField
              label="자격 검색"
              placeholder="자격 이름 검색 (예: SQLD)"
              value={query}
              onChange={(q) => {
                setQuery(q);
                if (list.current) list.current.scrollTop = 0;
              }}
              inputRef={input}
              className="bg-muted"
            />
            {/* 목록만 움직이고 검색칸과 등록 버튼은 제자리에 있다. 목록을 띄워 두어야 그 길이만큼 창이 길어지지 않는다 */}
            <div className="relative mt-2 min-h-40 flex-1">
              <ul
                ref={list}
                aria-label={query.trim() ? "검색 결과" : "전체 자격"}
                className="absolute inset-0 overflow-y-auto overscroll-contain"
                // 목록을 밀면 키보드를 내린다. 키보드에 가린 줄까지 보고 고를 수 있다
                onTouchMove={() => input.current?.blur()}
              >
                {matches.map((cert) => (
                  <li key={cert.id}>
                    <label className="press-row flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 py-2">
                      <input
                        type="checkbox"
                        checked={picks.includes(cert.id)}
                        onChange={() => toggle(cert.id)}
                        className="size-6 shrink-0 accent-primary-fill"
                      />
                      <span className="min-w-0 flex-1 text-15 font-semibold wrap-anywhere">
                        {cert.name}
                      </span>{" "}
                      <span className="shrink-0 text-sm font-semibold text-muted-foreground tabular-nums">
                        {formatPoints(cert.points)}점
                      </span>
                    </label>
                  </li>
                ))}
                {matches.length === 0 ? (
                  <li className="px-3 py-4 text-15 text-muted-foreground">
                    {query.trim()
                      ? "찾는 자격이 없어요. 다른 이름으로 찾아보세요."
                      : "모든 자격을 등록했어요."}
                  </li>
                ) : null}
              </ul>
            </div>
            {/* 고르기 전에도 같은 높이를 차지해서, 하나 골랐을 때 목록이 밀리지 않는다 */}
            <div className="mt-2 flex min-h-11 items-center">
              {picked.length ? (
                <ul
                  aria-label="고른 자격"
                  className="-mx-5 flex gap-2 overflow-x-auto overscroll-contain px-5"
                >
                  {[...picked].reverse().map((cert) => (
                    <li key={cert.id} className="shrink-0">
                      <Button
                        type="button"
                        variant="secondary"
                        className="rounded-full pr-3 whitespace-nowrap"
                        aria-label={`${cert.name} 빼기`}
                        onClick={() => toggle(cert.id)}
                      >
                        {cert.name}
                        <X aria-hidden="true" />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-1 text-sm text-muted-foreground">
                  가진 자격을 모두 고른 뒤 한 번에 등록할 수 있어요.
                </p>
              )}
            </div>
          </>
        )}

        {dated.map((cert) => (
          <PassedOnField
            key={cert.id}
            cert={cert}
            value={passedOn[cert.id] ?? ""}
            valid={inPeriod(cert)}
            onChange={(date) => setPassedOn((dates) => ({ ...dates, [cert.id]: date }))}
          />
        ))}

        <div className={cn("grid gap-2", fixedCert ? "mt-auto pt-5" : "pt-3")}>
          {saveCredentials.isError ? (
            <p role="alert" className="pop-in px-1 text-sm font-medium text-destructive">
              {friendlyError(saveCredentials.error, "등록하지 못했어요. 잠시 후 다시 눌러 주세요.")}
            </p>
          ) : null}
          <Button
            type="submit"
            size="touch"
            disabled={!canSave}
            pending={saveCredentials.isPending}
          >
            {!picked.length
              ? "자격을 골라 주세요"
              : !picked.every(inPeriod)
                ? "합격일을 적어 주세요"
                : fixedCert
                  ? "취득 등록"
                  : `${picked.length}개 등록`}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

function PassedOnField({
  cert,
  value,
  valid,
  onChange,
}: {
  cert: Cert;
  value: string;
  valid: boolean;
  onChange: (date: string) => void;
}) {
  const id = useId();
  const outOfPeriod = value !== "" && !valid;
  return (
    <div className="mt-3 grid gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {cert.name} 합격일
      </label>
      <input
        id={id}
        type="date"
        required
        max={kstTodayIso()}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={`${id}-period`}
        className="min-h-13 w-full min-w-0 rounded-xl bg-muted px-4 text-base outline-none focus:ring-2 focus:ring-ring"
      />
      <p
        id={`${id}-period`}
        role="status"
        className={cn("text-xs", outOfPeriod ? "text-destructive" : "text-muted-foreground")}
      >
        {outOfPeriod ? "최근 3년 안의 합격일을 적어 주세요." : "합격일부터 3년 동안 인정돼요."}
      </p>
    </div>
  );
}
