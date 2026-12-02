import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CATALOG, TIERS, getCert } from "@/lib/catalog";
import { kstTodayIso, parseIso } from "@/lib/kst";
import { formatPoints } from "@/lib/level";
import { useUserMutations } from "@/lib/user-data";

export type CredentialDialogState =
  | { mode: "add"; certId?: string }
  | { mode: "edit"; certId: string; acquiredOn: string };

const fieldClass =
  "h-12 w-full rounded-xl border border-input bg-background px-3 text-base outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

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
  const [acquiredOn, setAcquiredOn] = useState("");
  const today = kstTodayIso();

  useEffect(() => {
    if (!state) return;
    setCertId(state.certId ?? "");
    setAcquiredOn(state.mode === "edit" ? state.acquiredOn : "");
  }, [state]);

  const fixedCert = state?.certId ? getCert(state.certId) : undefined;
  const validDate = parseIso(acquiredOn) !== null && acquiredOn <= today;
  const canSave = !!getCert(certId) && validDate && !saveCredential.isPending;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    saveCredential.mutate(
      { certId, acquiredOn },
      {
        onSuccess: () => {
          toast.success(state?.mode === "edit" ? "취득일을 수정했습니다." : "취득 자격을 등록했습니다.");
          onClose();
        },
        onError: (error) => toast.error(`저장하지 못했습니다. ${error.message}`),
      },
    );
  };

  return (
    <Dialog open={state !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-[calc(100vw-2rem)] rounded-2xl sm:max-w-sm">
        <form onSubmit={submit} className="grid gap-5">
          <DialogHeader className="text-left">
            <DialogTitle className="text-xl">{state?.mode === "edit" ? "취득일 수정" : "취득 자격 등록"}</DialogTitle>
            <DialogDescription className="text-base">
              {fixedCert ? fixedCert.name : "보유한 자격과 취득일을 입력하세요."}
            </DialogDescription>
          </DialogHeader>

          {fixedCert ? null : (
            <label className="grid gap-1.5 text-base font-semibold">
              자격
              <select value={certId} onChange={(e) => setCertId(e.target.value)} className={fieldClass} required>
                <option value="">선택하세요</option>
                {TIERS.map((tier) => (
                  <optgroup key={tier} label={`${formatPoints(tier)}점`}>
                    {CATALOG.filter((c) => c.points === tier).map((c) => (
                      <option key={c.id} value={c.id} disabled={ownedIds.includes(c.id)}>
                        {c.name}
                        {ownedIds.includes(c.id) ? " (등록됨)" : ""}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
          )}

          <label className="grid gap-1.5 text-base font-semibold">
            취득일
            <input
              type="date"
              value={acquiredOn}
              max={today}
              onChange={(e) => setAcquiredOn(e.target.value)}
              className={fieldClass}
              required
            />
            {acquiredOn && !validDate ? (
              <span className="text-sm font-medium text-destructive">오늘 이전의 날짜를 입력하세요.</span>
            ) : null}
          </label>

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
