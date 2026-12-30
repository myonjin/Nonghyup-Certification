import { describe, expect, it } from "vitest";
import { friendlyError, OFFLINE } from "@/lib/friendly-error";
import { withWish } from "@/lib/user-data";

describe("퀘스트 목록에 넣고 빼기", () => {
  it("담은 순서를 지키고, 두 번 눌러도 한 번만 들어간다", () => {
    expect(withWish(["a", "b"], "c", true)).toEqual(["a", "b", "c"]);
    expect(withWish(["a", "b"], "b", true)).toEqual(["a", "b"]);
    expect(withWish(["a", "b", "c"], "b", false)).toEqual(["a", "c"]);
    expect(withWish(["a"], "b", false)).toEqual(["a"]);
  });
});

describe("저장·삭제가 실패했을 때 보여 줄 말", () => {
  it("앱이 쓴 한국어 안내는 그대로 보여 준다", () => {
    expect(friendlyError(new Error("이미 등록한 과목이에요."), "저장하지 못했어요")).toBe(
      "이미 등록한 과목이에요.",
    );
  });

  it.each(["Failed to fetch", "Load failed", "NetworkError when attempting to fetch resource."])(
    "인터넷이 끊긴 오류(%s)는 연결을 확인하라고 알린다",
    (message) => {
      expect(friendlyError(new TypeError(message), "저장하지 못했어요")).toBe(OFFLINE);
    },
  );

  it("서버의 영어 오류는 보여 주지 않는다", () => {
    const error = new Error('new row violates row-level security policy for table "user_wishlist"');
    expect(friendlyError(error, "저장하지 못했어요")).toBe("저장하지 못했어요");
    expect(friendlyError(undefined, "저장하지 못했어요")).toBe("저장하지 못했어요");
  });
});
