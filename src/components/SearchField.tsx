import { Search, X } from "lucide-react";
import { useId, useRef, useState, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * 이름으로 찾는 칸 (레벨표, 연간 일정, 자격 등록).
 * 쓰는 동안의 글자는 이 칸이 들고 있는다. 검색어를 주소에 남기는 화면은 값이 한 박자 늦게 돌아오는데,
 * 그 값으로 칸을 다시 채우면 치던 한글이 자모로 풀린다.
 */
export function SearchField({
  label,
  placeholder,
  value,
  onChange,
  inputRef,
  className,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  /** 키보드를 내려야 하는 화면이 준다 */
  inputRef?: RefObject<HTMLInputElement | null>;
  className?: string;
}) {
  const id = useId();
  const ownRef = useRef<HTMLInputElement>(null);
  const input = inputRef ?? ownRef;
  const composing = useRef(false);
  // 쳤지만 아직 값으로 돌아오지 않은 글자. 돌아오면 비워서, 밖에서 바꾼 값(필터 초기화)이 바로 보이게 한다
  const [draft, setDraft] = useState<string | null>(null);
  if (draft !== null && draft === value) setDraft(null);
  const shown = draft ?? value;

  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search
        className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <input
        ref={input}
        id={id}
        type="search"
        autoComplete="off"
        enterKeyHint="search"
        value={shown}
        // 한 글자를 만드는 중에는 찾지 않는다. 자음만 친 순간 목록이 비었다가 다시 차면 어지럽다
        onCompositionStart={() => {
          composing.current = true;
        }}
        onCompositionEnd={(event) => {
          composing.current = false;
          onChange(event.currentTarget.value);
        }}
        onChange={(event) => {
          setDraft(event.currentTarget.value);
          if (!composing.current) onChange(event.currentTarget.value);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
          // 찾기를 누르면 키보드를 내려 결과를 보여 준다. 폼 안에 있어도 폼을 보내지 않는다
          event.preventDefault();
          event.currentTarget.blur();
        }}
        placeholder={placeholder}
        className={cn(
          "min-h-12 w-full rounded-xl bg-card pr-12 pl-11 text-base outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring [&::-webkit-search-cancel-button]:hidden",
          className,
        )}
      />
      {shown ? (
        <Button
          type="button"
          variant="ghost"
          size="touch-icon"
          aria-label="검색어 지우기"
          className="absolute top-1/2 right-0.5 -translate-y-1/2 text-muted-foreground"
          onClick={() => {
            setDraft("");
            onChange("");
            input.current?.focus();
          }}
        >
          <X aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  );
}
