import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SHARE_IMAGE, pageHead } from "@/lib/seo";

const property = (head: ReturnType<typeof pageHead>, name: string) =>
  head.meta.find((tag) => "property" in tag && tag.property === name)?.content;

describe("링크 미리보기", () => {
  it("모든 화면에 제목, 설명, 큰 그림 태그를 넣는다", () => {
    const head = pageHead("일정 달력", "설명");
    expect(property(head, "og:title")).toBe("일정 달력 | 승진퀘스트");
    expect(property(head, "og:description")).toBe("설명");
    expect(property(head, "og:image")).toMatch(/^https:\/\//);
    expect(head.meta).toContainEqual({ name: "twitter:card", content: "summary_large_image" });
  });

  it("공유할 때 보이는 제목만 따로 정할 수 있다", () => {
    const head = pageHead("내 레벨", "설명", "승진퀘스트");
    expect(head.meta[0]).toEqual({ title: "내 레벨 | 승진퀘스트" });
    expect(property(head, "og:title")).toBe("승진퀘스트");
  });

  it("그림 파일이 있고 크기가 태그와 같다", () => {
    const file = `public${new URL(SHARE_IMAGE.url).pathname}`;
    expect(existsSync(file)).toBe(true);
    const png = readFileSync(file);
    // PNG는 16번째 바이트부터 가로와 세로가 차례로 적혀 있다
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([
      SHARE_IMAGE.width,
      SHARE_IMAGE.height,
    ]);
  });
});
