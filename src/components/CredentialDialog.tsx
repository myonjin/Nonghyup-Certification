import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import { Check, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getCert, searchCatalog, type Cert } from "@/lib/catalog";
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
  const [certId, setCertId] = useState("");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [passed, setPassed] = useState("");
  const listId = useId();

  useEffect(() => {
    if (!state) return;
    setPassed("");
    setCertId(state.certId ?? "");
    setQuery("");
    setActive(0);
  }, [state]);

  const fixedCert = state?.certId ? getCert(state.certId) : undefined;
  const selectedId = fixedCert?.id ?? certId;
  const showSuggestions = !fixedCert && !certId && query.trim().length > 0;
  const matches = showSuggestions
    ? searchCatalog({ q: query }).filter((cert) => !ownedIds.includes(cert.id))
    : [];
  const language = getCert(selectedId)?.category === "어학";
  const valid = !language || isEligible({ cert_id: selectedId, acquired_on: passed });
  const canSave =
    valid && !!getCert(selectedId) && !ownedIds.includes(selectedId) && !saveCredential.isPending;

  const choose = (cert: Cert) => {
    setCertId(cert.id);
    setQuery(cert.name);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    saveCredential.mutate(
      { certId: selectedId, acquiredOn: language ? passed : null },
      {
        onSuccess: () => {
          toast.success("취득 자격을 등록했습니다.");
          onClose();
        },
        onError: (error) => toast.error(`저장하지 못했습니다. ${error.message}`),
      },
    );
  };

  return (
    <Dialog open={state !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl sm:max-w-sm">
        <form onSubmit={submit} className="grid gap-5">
          <DialogHeader className="text-left">
            <DialogTitle className="text-xl">취득 자격 등록</DialogTitle>
            <DialogDescription className="text-base">
              {fixedCert ? fixedCert.name : "보유한 자격을 선택하세요."}
            </DialogDescription>
          </DialogHeader>

          {fixedCert ? null : (
            <div className="grid gap-1.5">
              <label htmlFor={`${listId}-input`} className="text-base font-semibold">
                자격 검색
              </label>
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-4 left-3 size-4 text-muted-foreground"
                />
                <input
                  id={`${listId}-input`}
                  role="combobox"
                  aria-autocomplete="list"
                  aria-controls={listId}
                  aria-expanded={showSuggestions && matches.length > 0}
                  aria-activedescendant={
                    showSuggestions && matches[active] ? `${listId}-${active}` : undefined
                  }
                  value={query}
                  autoComplete="off"
                  placeholder="예: SQLD, 컴퓨터활용능력"
                  className="h-12 w-full rounded-xl border border-input bg-background pr-3 pl-9 text-base focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setCertId("");
                    setActive(0);
                  }}
                  onKeyDown={(event) => {
                    if (!showSuggestions || event.nativeEvent.isComposing) return;
                    if (event.key === "Enter") {
                      event.preventDefault();
                      const match = matches[active];
                      if (match) choose(match);
                    } else if (
                      matches.length &&
                      (event.key === "ArrowDown" || event.key === "ArrowUp")
                    ) {
                      event.preventDefault();
                      const step = event.key === "ArrowDown" ? 1 : -1;
                      const index = (active + step + matches.length) % matches.length;
                      setActive(index);
                      document
                        .getElementById(`${listId}-${index}`)
                        ?.scrollIntoView({ block: "nearest" });
                    }
                  }}
                />
              </div>
              <ul
                id={listId}
                role="listbox"
                aria-label="검색 결과"
                hidden={!showSuggestions || matches.length === 0}
                className="max-h-48 overflow-y-auto overscroll-contain rounded-xl border border-border bg-card p-1"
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
                        "flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-sm hover:bg-accent",
                        index === active && "bg-accent text-accent-foreground",
                      )}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => choose(cert)}
                    >
                      <span className="min-w-0 break-words font-medium">{cert.name}</span>
                      <span className="shrink-0 text-xs font-semibold text-muted-foreground">
                        {formatPoints(cert.points)}점
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {showSuggestions && matches.length === 0 ? (
                <p role="status" className="px-2 text-sm text-muted-foreground">
                  등록할 수 있는 자격이 없어요.
                </p>
              ) : null}
              {certId ? (
                <p
                  role="status"
                  className="flex items-center gap-1 text-sm font-semibold text-brand-green-ink"
                >
                  <Check className="size-4" aria-hidden="true" /> 선택됨
                </p>
              ) : null}
            </div>
          )}

          {language && (
            <label className="grid gap-1 text-sm font-semibold">
              어학 합격일 · 합격일부터 3년간 인정
              <input
                type="date"
                required
                max={kstTodayIso()}
                className="rounded-lg border bg-background p-2"
                value={passed}
                onChange={(e) => setPassed(e.target.value)}
              />
              {passed && !valid && (
                <span className="text-destructive">최근 3년 이내의 합격일을 입력하세요.</span>
              )}
            </label>
          )}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" size="touch" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" size="touch" disabled={!canSave}>
              {saveCredential.isPending ? "저장 중…" : "저장"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
