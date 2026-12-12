import { describe, expect, it } from "vitest";
import { formatQuizText } from "@/lib/quiz-text";

describe("quiz text formatting", () => {
  it("reflows PDF line endings while keeping separate passages and labelled statements", () => {
    const text = [
      "다음 중 아래 설명에",
      "  해당하는 것은?",
      "",
      "제시된 사례를 바탕으로",
      " 조건을 판단한다.",
      " ㄱ. 첫 번째 조건 ㄴ. 두 번째 조건",
      " • 여러 줄에 걸친",
      "   세 번째 조건",
    ].join("\r\n");

    expect(formatQuizText(text)).toEqual([
      { kind: "prose", text: "다음 중 아래 설명에 해당하는 것은?" },
      { kind: "prose", text: "제시된 사례를 바탕으로 조건을 판단한다." },
      {
        kind: "list",
        items: [
          { marker: "ㄱ.", text: "첫 번째 조건" },
          { marker: "ㄴ.", text: "두 번째 조건" },
          { marker: "•", text: "여러 줄에 걸친 세 번째 조건" },
        ],
      },
    ]);
  });

  it("keeps Korean explanations starting with a command in prose", () => {
    const text = "ls -a는 숨김 항목을 포함해 표시합니다.";
    expect(formatQuizText(text)).toEqual([{ kind: "prose", text }]);
  });

  it("preserves command output, including indentation and empty lines in explicit blocks", () => {
    expect(
      formatQuizText("다음 명령의 결과는?\n# groupadd ihd1\ngroupadd: unable to lock group file"),
    ).toEqual([
      { kind: "prose", text: "다음 명령의 결과는?" },
      { kind: "code", text: "# groupadd ihd1\ngroupadd: unable to lock group file" },
    ]);
    expect(
      formatQuizText(
        "다음 결과의 설명은?\n\n```sh\n$ pwd\n\n  /home/user\n```\n\n권한을 확인한다.",
      ),
    ).toEqual([
      { kind: "prose", text: "다음 결과의 설명은?" },
      { kind: "code", text: "$ pwd\n\n  /home/user" },
      { kind: "prose", text: "권한을 확인한다." },
    ]);
  });
});
