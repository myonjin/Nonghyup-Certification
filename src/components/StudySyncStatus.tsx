import { CloudCheck, CloudUpload, AlertCircle } from "lucide-react";
import { Button } from "./ui/button";

export function StudySyncStatus({
  status,
  saveError,
  onRetry,
}: {
  status: "local" | "loading" | "saving" | "synced" | "error";
  saveError: boolean;
  onRetry: () => void;
}) {
  if (status === "local")
    return (
      <div className="rounded-2xl bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
        <p>
          {saveError
            ? "이 브라우저에 기록을 저장하지 못했어요. 화면을 나가면 기록이 사라질 수 있어요."
            : "비회원 학습은 이 브라우저에만 저장돼요."}
        </p>
        <a href="/auth" className="mt-1 inline-flex min-h-11 items-center font-bold text-primary">
          로그인하고 휴대폰·PC에서 이어서 공부하기
        </a>
      </div>
    );
  if (status === "error")
    return (
      <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-3">
        <p className="flex items-center gap-2 text-sm font-bold">
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          계정 동기화를 완료하지 못했어요
        </p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          연결을 확인하고 다시 시도해 주세요. ‘계정에 저장됨’이 표시된 뒤 다른 기기에서 이어서
          공부할 수 있어요.
        </p>
        <Button variant="outline" className="mt-2" onClick={onRetry}>
          동기화 다시 시도
        </Button>
      </div>
    );
  return (
    <div className="rounded-2xl bg-secondary/60 p-3">
      <p role="status" className="flex items-center gap-2 text-sm font-semibold text-brand-blue">
        {status === "synced" ? (
          <CloudCheck className="size-4" aria-hidden="true" />
        ) : (
          <CloudUpload className="size-4" aria-hidden="true" />
        )}
        {status === "synced"
          ? "계정에 저장됨"
          : status === "saving"
            ? "계정에 저장 중…"
            : "계정 기록을 불러오는 중…"}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        {status === "synced"
          ? "같은 계정으로 휴대폰·PC에서 이어서 공부할 수 있어요."
          : "다른 기기로 이동하기 전에 저장 완료를 확인해 주세요."}
      </p>
      {saveError ? (
        <p className="mt-2 text-xs text-destructive">
          브라우저 임시 저장을 사용할 수 없어요. 계정 저장이 끝날 때까지 화면을 유지해 주세요.
        </p>
      ) : null}
    </div>
  );
}
