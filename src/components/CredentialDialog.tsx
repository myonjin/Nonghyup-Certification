import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, Search } from "lucide-react";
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

export function CredentialDialog({
  state,
  ownedIds,
  onClose,
}: {
  state: CredentialDialogState | null;
  ownedIds: string[];
  onClose: () => void;
}) {
  const { saveCredential } = useUserMutations();
  const { reset } = saveCredential;
  const shown = useLast(state);
  const [certId, setCertId] = useState("");
  const [query, setQuery] = useState("");
  // 화살표 키로 고른 줄. 검색하면 첫 줄부터, 검색 전에는 아무것도 고르지 않은 상태(-1)로 시작한다
  const [active, setActive] = useState(-1);
  const [passedOn, setPassedOn] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!state) return;
    setPassedOn("");
    setCertId(state.certId ?? "");
    setQuery("");
    setActive(-1);
    reset();
  }, [state, reset]);

  const fixedCert = shown?.certId ? getCert(shown.certId) : undefined;
  const selected = fixedCert ?? getCert(certId);
  const typed = query.trim().length > 0;
  // 검색 전에는 전체 목록을 보여 준다. 이름을 정확히 몰라도 고를 수 있다
  const listing = !fixedCert && !certId;
  const matches = listing
    ? searchCatalog({ q: query }).filter((c) => !ownedIds.includes(c.id))
    : [];
  // 어학은 합격일부터 3년만 인정해서 날짜를 같이 받는다
  const language = selected?.category === "어학";
  const inPeriod = !language || isEligible({ cert_id: selected.id, acquired_on: passedOn || null });
  const canSave = !!selected && !ownedIds.includes(selected.id) && inPeriod;

  const choose = (cert: Cert) => {
    setCertId(cert.id);
    setQuery(cert.name);
    // 키보드를 내려서 아래의 등록 버튼이 보이게 한다
    input.current?.blur();
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSave || saveCredential.isPending) return;
    saveCredential.mutate(
      { certId: selected.id, acquiredOn: language ? passedOn : null },
      {
        onSuccess: () => {
          toast.success("취득 자격을 등록했어요.");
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
      {...(fixedCert ? {} : { initialFocus: input })}
    >
      <form onSubmit={submit} className="mt-4 flex min-h-0 flex-1 flex-col">
        {fixedCert ? null : (
          <>
            <label htmlFor={`${listId}-input`} className="sr-only">
              자격 검색
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
              />
              <input
                ref={input}
                id={`${listId}-input`}
                role="combobox"
                aria-autocomplete="list"
                aria-controls={listId}
                aria-expanded={matches.length > 0}
                aria-activedescendant={matches[active] ? `${listId}-${active}` : undefined}
                value={query}
                autoComplete="off"
                enterKeyHint="search"
                placeholder="자격 이름 검색 (예: SQLD)"
                className="min-h-12 w-full rounded-xl bg-muted pr-3 pl-11 text-base outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setCertId("");
                  setActive(event.target.value.trim() ? 0 : -1);
                }}
                onKeyDown={(event) => {
                  if (!listing || event.nativeEvent.isComposing) return;
                  if (event.key === "Enter") {
                    event.preventDefault();
                    const match = matches[active];
                    if (match) choose(match);
                  } else if (
                    matches.length &&
                    (event.key === "ArrowDown" || event.key === "ArrowUp")
                  ) {
                    event.preventDefault();
                    const index =
                      event.key === "ArrowDown"
                        ? (active + 1) % matches.length
                        : (active <= 0 ? matches.length : active) - 1;
                    setActive(index);
                    document
                      .getElementById(`${listId}-${index}`)
                      ?.scrollIntoView({ block: "nearest" });
                  }
                }}
              />
            </div>
          </>
        )}

        {selected ? (
          <div className="pop-in mt-4 flex items-center gap-3 rounded-2xl bg-accent px-4 py-3.5 text-accent-foreground">
            <Check className="size-5 shrink-0" aria-hidden="true" />
            <p className="min-w-0 flex-1 font-bold wrap-anywhere">{selected.name}</p>
            <p className="shrink-0 text-sm font-bold tabular-nums">
              {formatPoints(selected.points)}점
            </p>
          </div>
        ) : null}

        {language ? (
          <label className="mt-4 grid gap-1.5 text-sm font-semibold">
            합격일
            <input
              type="date"
              required
              max={kstTodayIso()}
              value={passedOn}
              onChange={(event) => setPassedOn(event.target.value)}
              aria-describedby={`${listId}-period`}
              className="min-h-13 w-full min-w-0 rounded-xl bg-muted px-4 text-base font-normal outline-none focus:ring-2 focus:ring-ring"
            />
            <span
              id={`${listId}-period`}
              role="status"
              className={cn(
                "text-xs font-normal",
                passedOn && !inPeriod ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {passedOn && !inPeriod
                ? "최근 3년 안의 합격일을 적어 주세요."
                : "합격일부터 3년 동안 인정돼요."}
            </span>
          </label>
        ) : null}

        {listing ? (
          <ul
            id={listId}
            role="listbox"
            aria-label={typed ? "검색 결과" : "전체 자격"}
            className="mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain"
          >
            {matches.map((cert, index) => (
              <li key={cert.id} role="presentation">
                <button
                  id={`${listId}-${index}`}
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  tabIndex={-1}
                  className={cn(
                    "press-row flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-15",
                    index === active && "bg-muted",
                  )}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(cert)}
                >
                  <span className="min-w-0 font-semibold wrap-anywhere">{cert.name}</span>
                  <span className="shrink-0 text-sm font-semibold text-muted-foreground tabular-nums">
                    {formatPoints(cert.points)}점
                  </span>
                </button>
              </li>
            ))}
            {matches.length === 0 ? (
              <li role="presentation" className="px-3 py-4 text-15 text-muted-foreground">
                {typed
                  ? "찾는 자격이 없어요. 다른 이름으로 찾아보세요."
                  : "모든 자격을 등록했어요."}
              </li>
            ) : null}
          </ul>
        ) : null}

        <div className="mt-auto grid gap-2 pt-5">
          {saveCredential.isError ? (
            <p role="alert" className="pop-in px-1 text-sm font-medium text-destructive">
              {friendlyError(saveCredential.error, "등록하지 못했어요. 잠시 후 다시 눌러 주세요.")}
            </p>
          ) : null}
          <Button type="submit" size="touch" disabled={!canSave} pending={saveCredential.isPending}>
            {selected ? "취득 등록" : "자격을 골라 주세요"}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
