import { useRef, type ReactNode } from "react";
import { Sheet } from "@/components/Sheet";
import { Button } from "@/components/ui/button";

/**
 * 되돌릴 수 없는 일(삭제)을 하기 전에 한 번 더 묻는 창.
 * 무엇이 사라지는지 적고, 버튼에는 "확인"이 아니라 하는 일("자격 삭제")을 그대로 쓴다. 처음 초점은 "취소"에 있다.
 */
export function ConfirmSheet({
  open,
  onClose,
  title,
  children,
  confirmLabel,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** 무엇이 어떻게 되는지 */
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      description={children}
      hideClose
      initialFocus={cancel}
    >
      <div className="mt-6 grid gap-2">
        <Button
          type="button"
          variant="destructive"
          size="touch"
          onClick={() => {
            onClose();
            onConfirm();
          }}
        >
          {confirmLabel}
        </Button>
        <Button
          ref={cancel}
          type="button"
          variant="ghost"
          size="touch"
          className="bg-muted"
          onClick={onClose}
        >
          취소
        </Button>
      </div>
    </Sheet>
  );
}
