import { useState } from "react";

/**
 * 창이 닫히는 동안 보여 줄 마지막 값. 닫는 순간 값이 null이 되어도, 창이 내려가는 0.3초 동안 내용이 비거나 바뀌지 않는다.
 */
export function useLast<T>(value: T | null): T | null {
  const [last, setLast] = useState(value);
  if (value !== null && value !== last) setLast(value);
  return value ?? last;
}
