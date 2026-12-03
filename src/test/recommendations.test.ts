import { describe, expect, it } from "vitest";
import { CATALOG } from "@/lib/catalog";
import {
  RECOMMENDATION_PROFILES,
  RECOMMENDATION_SCOPE,
  UNRANKED_CERTIFICATIONS,
  recommendCertifications,
} from "@/lib/recommendations";

describe("next certification recommendations", () => {
  it("accounts for all 40 in-scope certifications without inventing rankings for internal or ambiguous qualifications", () => {
    const ids = [
      ...RECOMMENDATION_PROFILES.map((p) => p.certId),
      ...UNRANKED_CERTIFICATIONS.map(({ cert }) => cert.id),
    ];
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.sort()).toEqual(RECOMMENDATION_SCOPE.map((cert) => cert.id).sort());
    expect(ids).toHaveLength(40);
    expect(UNRANKED_CERTIFICATIONS.map(({ cert }) => cert.id)).toContain("industrial-engineer");
    expect(UNRANKED_CERTIFICATIONS.map(({ cert }) => cert.id)).toContain("variable-insurance");
    for (const cert of RECOMMENDATION_SCOPE) {
      expect([0.5, 1]).toContain(cert.points);
      expect(["어학", "전문자격"]).not.toContain(cert.category);
      expect(cert.id).not.toBe("engineer");
    }
  });

  it("keeps eligibility-dependent choices out of the default recommendations", () => {
    const defaults = recommendCertifications([]);
    expect(defaults.length).toBeGreaterThan(3);
    expect(defaults.every((r) => !r.profile.condition)).toBe(true);
    expect(defaults.map((r) => r.cert.id)).not.toContain("fund-adviser");
    const conditional = recommendCertifications([], { includeConditional: true });
    expect(conditional.find((r) => r.cert.id === "fund-adviser")?.profile.condition).toBeTruthy();
    expect(conditional.find((r) => r.cert.id === "cra")?.profile.condition).toContain("실무경력");
  });

  it("omits held, shadowed and already planned certifications", () => {
    const results = recommendCertifications(["computer-1", "adsp"], {
      wishlistIds: ["fx-kbi-1"],
      includeConditional: true,
    });
    const ids = results.map((r) => r.cert.id);
    expect(ids).not.toContain("computer-1");
    expect(ids).not.toContain("computer-2");
    expect(ids).not.toContain("adsp");
    expect(ids).not.toContain("fx-kbi-1");
    expect(ids).toContain("fx-kbi-2");
  });

  it("shows only the incremental score for a higher family grade", () => {
    const upgrade = recommendCertifications(["computer-2"]).find((r) => r.cert.id === "computer-1");
    expect(upgrade?.cert.points).toBe(1);
    expect(upgrade?.gain).toMatchObject({ points: 0.5, levels: 5, reason: "upgrade" });
  });

  it("respects the remaining promotion points and stops at Lv.100", () => {
    const almost = ["phd", "lawyer", "kicpa", "adsp"];
    expect(
      recommendCertifications(almost, { tier: 1 }).every(
        (r) => r.gain.points === 0.5 && r.gain.levels === 5,
      ),
    ).toBe(true);
    expect(recommendCertifications([...almost, "sqld"], { includeConditional: true })).toEqual([]);
  });

  it("filters each point tier while retaining increasing estimated preparation burden", () => {
    for (const tier of [0.5, 1] as const) {
      const results = recommendCertifications([], { tier, includeConditional: true });
      expect(results.length).toBeGreaterThan(0);
      expect(results.every((r) => r.cert.points === tier)).toBe(true);
      const difficulties = results.map((r) => r.profile.difficulty);
      expect(difficulties).toEqual([...difficulties].sort((a, b) => a - b));
    }
  });

  it("never changes catalog ordering or invents qualifications for unknown user data", () => {
    const ids = CATALOG.map((cert) => cert.id);
    expect(recommendCertifications(["missing-id"])).toEqual(recommendCertifications([]));
    expect(CATALOG.map((cert) => cert.id)).toEqual(ids);
  });
});
