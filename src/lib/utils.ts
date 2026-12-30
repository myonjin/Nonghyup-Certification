import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// styles.css에서 새로 만든 글자 크기 이름. 알려 주지 않으면 text-sm과 겹쳐 써도 지워지지 않는다.
const twMerge = extendTailwindMerge({
  extend: { classGroups: { "font-size": [{ text: ["15", "17", "title", "level", "tab"] }] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
