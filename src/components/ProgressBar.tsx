import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

const clamp = (value: number) => (Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0);

/**
 * 진행 막대. 처음 그려질 때 0에서 값까지 부드럽게 차오른다(styles.css의 .bar-fill).
 * preview는 "여기까지 갈 수 있어요"를 옅게 먼저 그린다.
 */
export function ProgressBar({
  value,
  preview,
  label,
  valueText,
  className,
  barClassName = "bg-brand-green",
}: {
  /** 0~100 */
  value: number;
  preview?: number;
  label: string;
  valueText?: string;
  className?: string;
  barClassName?: string;
}) {
  const now = clamp(value);
  const layer = (percent: number, tone: string) => (
    <span
      className={cn("bar-fill absolute inset-0 rounded-full", tone)}
      style={{ "--progress": `${percent}%` } as CSSProperties}
    />
  );
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(now)}
      aria-valuetext={valueText}
      className={cn("relative isolate h-2.5 overflow-hidden rounded-full bg-track", className)}
    >
      {preview !== undefined && preview > now ? layer(clamp(preview), "bg-brand-green/35") : null}
      {layer(now, barClassName)}
    </div>
  );
}
