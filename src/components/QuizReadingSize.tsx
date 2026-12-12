import { ALargeSmall } from "lucide-react";
import { Button } from "./ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";

import { readingSizes, saveQuizSize, type ReadingSize } from "@/lib/quiz-reading";
export function QuizReadingSize({
  size,
  onChange,
}: {
  size: ReadingSize;
  onChange: (size: ReadingSize) => void;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          className="size-11 [&_svg]:size-6"
          aria-label="글자 크기"
          title="글자 크기"
        >
          <ALargeSmall className="size-6" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={12} aria-label="글자 크기" className="w-64 p-3">
        <p className="mb-2 text-sm font-semibold">글자 크기</p>
        <div className="grid grid-cols-3 gap-1">
          {(Object.keys(readingSizes) as ReadingSize[]).map((value) => (
            <Button
              key={value}
              aria-pressed={size === value}
              variant={size === value ? "default" : "ghost"}
              className="min-h-11 px-1"
              onClick={() => {
                onChange(value);
                saveQuizSize(value);
              }}
            >
              {value}
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
