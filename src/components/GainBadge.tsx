import { formatPoints, type Gain } from "@/lib/level";
import { cn } from "@/lib/utils";

export function gainText(gain: Gain): string {
  const amount = `+${formatPoints(gain.points)}점 · Lv +${gain.levels}`;
  switch (gain.reason) {
    case "owned":
      return "취득 완료";
    case "shadowed":
      return "추가 점수 없음 · 같은 계열 상위 등급 보유";
    case "capped":
      return "추가 점수 없음 · 만점 도달";
    case "upgrade":
      return `${amount} · ${gain.replaces?.name ?? "하위 등급"} 대체`;
    case "partial":
      return `${amount} · 만점까지만 반영`;
    case "full":
      return amount;
  }
}

export function GainBadge({ gain, className }: { gain: Gain; className?: string }) {
  const positive = gain.points > 0;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-sm leading-snug font-semibold wrap-anywhere",
        positive ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground",
        gain.reason === "owned" && "bg-accent text-accent-foreground",
        className,
      )}
    >
      {gainText(gain)}
    </span>
  );
}
