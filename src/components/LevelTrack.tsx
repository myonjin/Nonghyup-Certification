import { MAX_LEVEL } from "@/lib/level";

export function LevelTrack({ level, preview = level }: { level: number; preview?: number }) {
  return (
    <div
      role="progressbar"
      aria-label="레벨 진행도"
      aria-valuemin={0}
      aria-valuemax={MAX_LEVEL}
      aria-valuenow={level}
      aria-valuetext={`레벨 ${level} / ${MAX_LEVEL}${preview > level ? `, 퀘스트 달성 시 레벨 ${preview}` : ""}`}
      className="relative h-2.5 overflow-hidden rounded-full bg-brand-green-ink/12"
    >
      {preview > level ? (
        <span
          className="absolute inset-y-0 left-0 rounded-full bg-brand-green/35 motion-safe:transition-[width] motion-safe:duration-300"
          style={{ width: `${(preview / MAX_LEVEL) * 100}%` }}
        />
      ) : null}
      <span
        className="absolute inset-y-0 left-0 rounded-full bg-brand-green motion-safe:transition-[width] motion-safe:duration-300"
        style={{ width: `${(level / MAX_LEVEL) * 100}%` }}
      />
    </div>
  );
}
