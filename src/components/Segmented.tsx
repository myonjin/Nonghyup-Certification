import { cn } from "@/lib/utils";

/**
 * 나란한 것 중 하나를 고르는 조각 버튼 (자격증 | 통신연수, 월간 | 연간, 점수별 보기 …).
 * 어느 화면에서든 같은 모양이고, 조각 하나하나가 44px 이상이다.
 * 조각이 넷 이상이면 반씩 묶는다. 글자를 크게 키워 한 줄에 안 들어가면 반씩 두 줄이 된다(minWidth는 조각 하나의 최소 폭).
 */
export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
  minWidth = "4.5em",
  disabled = false,
  className,
}: {
  label: string;
  value: T;
  options: readonly (readonly [value: T, label: string])[];
  onChange: (value: T) => void;
  minWidth?: string;
  disabled?: boolean;
  className?: string;
}) {
  const half = options.length > 3 ? Math.ceil(options.length / 2) : options.length;
  const groups = [options.slice(0, half), options.slice(half)].filter((group) => group.length);
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("flex flex-wrap rounded-xl bg-track p-[3px] text-sm font-bold", className)}
    >
      {groups.map((group) => (
        <div
          key={String(group[0]?.[0])}
          className="grid min-w-0 grow"
          style={{
            flexGrow: group.length,
            flexBasis: `min(100%, calc(${group.length} * ${minWidth}))`,
            gridTemplateColumns: `repeat(${group.length}, minmax(0, 1fr))`,
          }}
        >
          {group.map(([key, text]) => {
            const on = key === value;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={on}
                disabled={disabled}
                onClick={() => {
                  if (!on) onChange(key);
                }}
                className={cn(
                  "press min-h-11 rounded-[15px] px-1 py-1 leading-tight tabular-nums disabled:opacity-60",
                  on ? "bg-raised text-foreground shadow-sm" : "text-muted-foreground",
                )}
              >
                {text}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
