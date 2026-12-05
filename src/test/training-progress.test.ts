import { describe, it, expect } from "vitest";
import { trainingStanding } from "@/lib/training-progress";

describe("separate training requirement", () => {
  it("counts only passed courses and caps progress at five without losing the actual count", () => {
    expect(trainingStanding([])).toEqual({ passed: 0, remaining: 5, progress: 0 });
    const courses = Array.from({ length: 7 }, (_, i) => ({
      id: String(i),
      course_name: String(i),
      passed: i < 3,
    }));
    expect(trainingStanding(courses)).toEqual({ passed: 3, remaining: 2, progress: 60 });
    expect(trainingStanding(courses.map((c) => ({ ...c, passed: true })))).toEqual({
      passed: 7,
      remaining: 0,
      progress: 100,
    });
  });
});
