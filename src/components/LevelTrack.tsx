import { ProgressBar } from "@/components/ProgressBar";
import { MAX_LEVEL } from "@/lib/level";

export function LevelTrack({ level, preview = level }: { level: number; preview?: number }) {
  return (
    <ProgressBar
      label="레벨 진행도"
      value={(level / MAX_LEVEL) * 100}
      preview={(preview / MAX_LEVEL) * 100}
      valueText={`레벨 ${level} / ${MAX_LEVEL}${preview > level ? `, 퀘스트 달성 시 레벨 ${preview}` : ""}`}
      className="bg-brand-green-ink/12"
    />
  );
}
