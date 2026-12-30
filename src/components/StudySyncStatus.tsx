import type { ReactNode } from "react";
import { AlertCircle, CloudCheck, CloudUpload, HardDrive } from "lucide-react";
import { Button } from "./ui/button";

/**
 * 학습 기록이 어디에 저장됐는지. 잘되고 있을 때는 한 줄로 조용히, 문제가 있을 때만 크게 보인다.
 * signIn은 비회원에게 보여 줄 로그인 링크다 (라우터가 있는 화면에서 넣어 준다).
 */
export function StudySyncStatus({
  status,
  saveError,
  onRetry,
  signIn,
}: {
  status: "local" | "loading" | "saving" | "synced" | "error";
  saveError: boolean;
  onRetry: () => void;
  signIn?: ReactNode;
}) {
  if (status === "error")
    return (
      <div role="alert" className="rounded-2xl bg-destructive-weak p-4">
        <p className="flex items-center gap-2 text-sm font-bold text-destructive">
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          계정에 저장하지 못했어요
        </p>
        <p className="mt-1.5 text-sm leading-relaxed">
          푼 내용은 이 화면에 그대로 있어요. 인터넷을 확인하고 다시 눌러 주세요. ‘계정에 저장됨’이
          보이면 다른 기기에서 이어서 공부할 수 있어요.
        </p>
        <Button variant="outline" className="mt-3" onClick={onRetry}>
          다시 저장하기
        </Button>
      </div>
    );
  if (saveError)
    return (
      <p role="alert" className="rounded-2xl bg-brand-gold-soft p-4 text-sm text-brand-gold-ink">
        {status === "local"
          ? "이 브라우저에 기록을 저장하지 못했어요. 화면을 나가면 기록이 사라질 수 있어요."
          : "브라우저 임시 저장을 쓸 수 없어요. ‘계정에 저장됨’이 보일 때까지 화면을 그대로 두세요."}
      </p>
    );
  if (status === "local")
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-3 px-1 text-sm text-muted-foreground">
        <p className="flex items-center gap-1.5">
          <HardDrive className="size-4 shrink-0" aria-hidden="true" />이 브라우저에만 저장돼요
        </p>
        {signIn}
      </div>
    );
  const Icon = status === "synced" ? CloudCheck : CloudUpload;
  return (
    <p role="status" className="flex items-center gap-1.5 px-1 text-sm text-muted-foreground">
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      {status === "synced"
        ? "계정에 저장됨 · 다른 기기에서도 이어서 풀 수 있어요"
        : status === "saving"
          ? "계정에 저장 중…"
          : "계정 기록을 불러오는 중…"}
    </p>
  );
}
