import { Star } from "lucide-react";
import { MAX_LEVEL, TRACK_STEPS } from "@/lib/level";
import { cn } from "@/lib/utils";

// 20 steps of 5 levels each, finished by a gold star at Lv 100.
export function LevelTrack({ level, preview }: { level: number; preview?: number }) {
  const perStep = MAX_LEVEL / TRACK_STEPS;
  const filled = Math.floor(level / perStep);
  const previewFilled = Math.floor((preview ?? level) / perStep);
  const complete = level >= MAX_LEVEL;
  return (
    <div>
      <div
        role="progressbar"
        aria-label="레벨 진행도"
        aria-valuemin={0}
        aria-valuemax={MAX_LEVEL}
        aria-valuenow={level}
        aria-valuetext={`레벨 ${level} / ${MAX_LEVEL}`}
        className="flex items-center gap-[3px]"
      >
        {Array.from({ length: TRACK_STEPS }, (_, i) => (
          <span
            key={i}
            data-filled={i < filled}
            className={cn(
              "h-2.5 flex-1 rounded-full bg-track transition-colors",
              i < previewFilled && "bg-brand-green/35",
              i < filled && "bg-brand-green",
            )}
          />
        ))}
        <span
          className={cn(
            "ml-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-gold-soft",
            complete && "bg-brand-gold ring-4 ring-brand-gold/30",
          )}
        >
          <Star
            className={cn("size-5 fill-brand-gold text-brand-gold-ink", complete && "fill-background")}
            strokeWidth={1.5}
            aria-hidden="true"
          />
        </span>
      </div>
      <div className="mt-1.5 flex justify-between pr-10 text-xs font-medium text-muted-foreground" aria-hidden="true">
        <span>0</span>
        <span>25</span>
        <span>50</span>
        <span>75</span>
        <span>100</span>
      </div>
    </div>
  );
}
