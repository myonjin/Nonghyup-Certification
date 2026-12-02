import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--brand-green)" />
      <path
        d="M16 6.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L16 21.3l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z"
        fill="var(--brand-gold)"
        stroke="var(--foreground)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <header className="px-5 pt-3 pb-4 sm:pt-5">
      <Link
        to="/"
        className="-ml-1 mb-1 inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-sm font-bold tracking-tight text-brand-green-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <BrandMark className="size-6 shrink-0" />
        승진퀘스트
      </Link>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <div className="min-w-0">
          <h1 className="text-[1.875rem] leading-[1.15] font-extrabold tracking-tight">{title}</h1>
          {description ? <p className="mt-1.5 text-sm text-muted-foreground [overflow-wrap:anywhere]">{description}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
    </header>
  );
}
