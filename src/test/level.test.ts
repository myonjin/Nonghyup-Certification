import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CATALOG, searchCatalog } from "@/lib/catalog";
import { computeGain, computeStanding, levelFromPoints } from "@/lib/level";

describe("catalog", () => {
  it("has 69 entries with unique ids, split 5/5/8/28/23 by points", () => {
    expect(CATALOG).toHaveLength(69);
    expect(new Set(CATALOG.map((c) => c.id)).size).toBe(69);
    const count = (p: number) => CATALOG.filter((c) => c.points === p).length;
    expect([count(3), count(2), count(1.5), count(1), count(0.5)]).toEqual([5, 5, 8, 28, 23]);
  });

  it("matches the database seed", () => {
    const sql = readFileSync("supabase/migrations/20261230000100_seed_certifications.sql", "utf8");
    for (const c of CATALOG) {
      expect(sql).toContain(
        `('${c.id}', '${c.name}', ${c.points.toFixed(1)}, '${c.category}', ${c.family ? `'${c.family}'` : "null"},`,
      );
    }
    expect(sql.match(/^ {2}\('/gm)).toHaveLength(69);
  });

  it("searches by name or alias and filters by points", () => {
    expect(searchCatalog({ q: "토익" }).map((c) => c.id)).toEqual(["toeic-800", "toeic-600"]);
    expect(searchCatalog({ tier: 2 })).toHaveLength(5);
    expect(searchCatalog({ q: "sql", tier: 0.5 }).map((c) => c.id)).toEqual(["sqld"]);
  });
});

describe("level", () => {
  it("is zero for a new user", () => {
    expect(computeStanding([])).toMatchObject({ points: 0, level: 0 });
  });

  it("maps 10 points to Lv 100 and 0.5 points to five levels", () => {
    expect(levelFromPoints(10)).toBe(100);
    expect(levelFromPoints(0.5)).toBe(5);
    expect(computeStanding(["sqld"]).level).toBe(5);
  });

  it("counts only the highest grade within a family", () => {
    const standing = computeStanding(["engineer", "industrial-engineer", "professional-engineer"]);
    expect(standing.points).toBe(3);
    expect(standing.shadowed.map((c) => c.id).sort()).toEqual(["engineer", "industrial-engineer"]);
    expect(computeStanding(["toeic-800", "toeic-600"]).points).toBe(1);
  });

  it("applies family caps except for the two KBI FX classes", () => {
    expect(computeStanding(["frm-garp", "frm-kofia"]).points).toBe(1.5);
    expect(computeStanding(["fx-kbi-1", "fx-kbi-2"]).points).toBe(1);
    expect(computeStanding(["fx-kbi-1", "fx-kbi-2", "fx-nh"]).points).toBe(1);
    expect(computeStanding(["loan-officer-nh", "loan-officer-kbi"]).points).toBe(1.5);
  });

  it("caps the total at 10 points", () => {
    const standing = computeStanding(["phd", "lawyer", "kicpa", "architect"]);
    expect(standing.rawPoints).toBe(12);
    expect(standing.points).toBe(10);
    expect(standing.level).toBe(100);
  });

  it("shows the incremental gain with family and cap applied", () => {
    expect(computeGain([], "sqld")).toMatchObject({ points: 0.5, levels: 5, reason: "full" });
    // 기사(1) held, 기술사(3) replaces it: +2, not +3.
    expect(computeGain(["engineer"], "professional-engineer")).toMatchObject({
      points: 2,
      levels: 20,
      reason: "upgrade",
    });
    // A lower grade adds nothing.
    expect(computeGain(["engineer"], "industrial-engineer")).toMatchObject({
      points: 0,
      reason: "shadowed",
    });
    // 9 points held, a 3-point cert only adds 1.
    expect(computeGain(["phd", "lawyer", "kicpa"], "architect")).toMatchObject({
      points: 1,
      levels: 10,
      reason: "partial",
    });
    expect(computeGain(["phd", "lawyer", "kicpa", "architect"], "cfa")).toMatchObject({
      points: 0,
      reason: "capped",
    });
    expect(computeGain(["sqld"], "sqld").reason).toBe("owned");
  });
});
