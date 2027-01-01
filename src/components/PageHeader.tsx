import type { ReactElement, ReactNode } from "react";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--brand-green)" />
      <path
        d="M16 6.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L16 21.3l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z"
        fill="var(--brand-gold)"
        stroke="var(--on-gold)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 제목줄 오른쪽의 할 일 버튼 모양. 글자만 두지 않고 44px 크기를 준다. */
export const HEADER_ACTION =
  "press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-card px-4 text-15 font-bold text-primary";

/**
 * 화면 제목. 탭의 첫 화면은 큰 제목만, 안으로 들어간 화면은 back에 BackLink를 준다.
 * 뒤로 가기 줄은 아래로 내려도 위에 남아서 언제든 나갈 수 있고, 내용은 그 밑으로 옅어지며 지나간다(.nav-row).
 * PC에서는 뒤로 가기, 제목, 설명을 한 줄에 모은다. 메뉴가 늘 위에 있어서 뒤로 가기 줄을 붙여 두지 않는다.
 * 뼈대 화면(Skeletons.tsx)도 이걸 그대로 써서 내용이 들어올 때 제목이 흔들리지 않는다.
 */
export function PageHeader({
  title,
  description,
  action,
  back,
  brand = false,
}: {
  title: string;
  description?: ReactNode | undefined;
  action?: ReactNode;
  back?: ReactElement;
  /** 앱 이름을 제목 위에 보인다. 처음 들어오는 화면(내 레벨)에만 쓴다 */
  brand?: boolean;
}) {
  const detail = description ? (
    <p className="mt-1 text-sm text-muted-foreground wrap-anywhere pc:mt-0 pc:text-15">
      {description}
    </p>
  ) : null;

  if (back)
    return (
      <div className="contents pc:flex pc:items-center pc:gap-4 pc:px-4 pc:pt-8 pc:pb-5">
        <div className="nav-row sticky top-0 z-20 flex items-center justify-between gap-3 px-4 pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-3 pc:static pc:bg-none pc:p-0">
          {back}
          {action}
        </div>
        <header className="px-5 pb-4 pc:flex pc:min-w-0 pc:flex-wrap pc:items-baseline pc:gap-x-4 pc:p-0">
          <h1 className="text-2xl font-extrabold tracking-tight wrap-anywhere pc:text-title">
            {title}
          </h1>
          {detail}
        </header>
      </div>
    );

  return (
    <header className="px-5 pt-[calc(env(safe-area-inset-top,0px)+20px)] pb-4 pc:flex pc:flex-wrap pc:items-baseline pc:gap-x-4 pc:pt-8 pc:pb-5">
      {brand ? (
        <p className="mb-2 flex items-center gap-2 text-sm font-bold tracking-tight text-brand-green-ink pc:hidden">
          <BrandMark className="size-6 shrink-0" />
          승진퀘스트
        </p>
      ) : null}
      {/* 글자를 크게 키우면 오른쪽 버튼이 제목 아래로 내려간다 (제목도 버튼도 잘리지 않는다) */}
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2 pc:contents">
        <h1 className="min-w-0 text-title font-extrabold tracking-tight">{title}</h1>
        {action ? (
          <div className="shrink-0 pc:order-last pc:-mr-1 pc:ml-auto pc:self-center">{action}</div>
        ) : null}
      </div>
      {detail}
    </header>
  );
}
