import { createLink, useRouter } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { forwardRef, type AnchorHTMLAttributes } from "react";
import { goBack } from "@/lib/app-history";

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & {
  /** 화면에는 화살표만 보이므로, 어디로 돌아가는지 읽어 줄 말 */
  label: string;
};

const BackAnchor = forwardRef<HTMLAnchorElement, Props>(({ label, onClick, ...props }, ref) => {
  const router = useRouter();
  return (
    <a
      {...props}
      ref={ref}
      className="press grid size-11 shrink-0 place-items-center rounded-full bg-card text-foreground"
      onClick={(event) => {
        // 새 탭으로 열기(가운데 클릭, Ctrl·⌘ 클릭)는 보통 링크처럼 둔다
        const plain =
          event.button === 0 &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey;
        if (plain && goBack(router)) event.preventDefault();
        else onClick?.(event);
      }}
    >
      <ChevronLeft className="-ml-0.5 size-6" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </a>
  );
});
BackAnchor.displayName = "BackAnchor";

/**
 * 안으로 들어간 화면의 왼쪽 위 뒤로 가기. PageHeader의 back에 넣는다.
 * 앱 안에서 왔으면 온 곳으로 기록을 되감고, 주소로 바로 들어왔으면 to로 간다(지금 기록을 갈아 끼운다).
 */
export const BackLink = createLink(BackAnchor);
