import { describe, expect, it } from "vitest";
import { leaderboardLabel, maskLeaderboardName } from "@/lib/leaderboard-name";

describe("leaderboard profile names", () => {
  it("masks Korean names without returning the full name", () => {
    expect(maskLeaderboardName("김하준")).toBe("김*준");
    expect(maskLeaderboardName(" 이수 ")).toBe("이*");
    expect(maskLeaderboardName("남궁민수")).toBe("남**수");
    expect(maskLeaderboardName("김가나다라")).toBe("김***라");
  });

  it("does not expose invalid, single-character, or email-like names", () => {
    for (const name of ["", "김", "person@example.com", "김 하준", "김가나다라마"]) {
      expect(maskLeaderboardName(name)).toBeNull();
    }
  });

  it("renders masked server names and safely falls back for other rows", () => {
    const alias = "퀘스터 000001";
    expect(leaderboardLabel({ alias, masked_name: "김*준" })).toBe("김*준");
    expect(leaderboardLabel({ alias, masked_name: "이*" })).toBe("이*");
    expect(leaderboardLabel({ alias, masked_name: null })).toBe(alias);
    expect(leaderboardLabel({ alias })).toBe(alias);
    expect(leaderboardLabel({ alias, masked_name: "김하준" })).toBe(alias);
  });
});
