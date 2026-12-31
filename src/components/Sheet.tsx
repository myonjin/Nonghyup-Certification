import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * 아래에서 올라오는 창. 하던 화면을 떠나지 않고 짧은 일 하나(자격 등록, 순위 보기)를 할 때 쓴다.
 * 브라우저의 <dialog>라서 초점 가두기와 Esc 닫기를 브라우저가 해 준다. 바깥을 눌러도 닫힌다.
 * 모양과 움직임은 styles.css의 .sheet.
 */
export function Sheet({
  open,
  onClose,
  title,
  description,
  tall = false,
  hideClose = false,
  initialFocus,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  /** 검색처럼 키보드가 올라오거나 목록이 긴 창은 처음부터 높게 연다 */
  tall?: boolean;
  hideClose?: boolean;
  /** 열리면 처음 초점을 둘 버튼. 없으면 창의 첫 버튼. 입력칸은 주지 않는다(창이 올라오는 도중에 키보드가 떠서 창이 밀린다) */
  initialFocus?: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      initialFocus?.current?.focus();
      // 글자를 크게 키우면 창이 화면보다 길다. 초점을 따라 내려가지 않고 제목부터 보이게 한다
      dialog.scrollTop = 0;
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initialFocus]);

  return (
    <dialog
      ref={ref}
      className={cn("sheet", tall && "sheet-tall")}
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-body` : undefined}
      onClose={onClose}
      // 창 안쪽은 아래 div가 다 덮고 있어서, dialog 자신이 눌렸다면 바깥(어두운 곳)이다
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex min-h-full flex-col px-5 pt-6 pb-[calc(env(safe-area-inset-bottom,0px)+16px)]">
        <div className="flex items-start justify-between gap-3">
          <h2
            id={`${id}-title`}
            className="min-w-0 px-1 pt-1.5 text-xl font-extrabold tracking-tight"
          >
            {title}
          </h2>
          {hideClose ? null : (
            <button
              type="button"
              aria-label="닫기"
              onClick={onClose}
              className="press -mr-1 grid size-11 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          )}
        </div>
        {description ? (
          <div id={`${id}-body`} className="mt-1.5 px-1 text-15 text-muted-foreground">
            {description}
          </div>
        ) : null}
        {children}
      </div>
    </dialog>
  );
}
