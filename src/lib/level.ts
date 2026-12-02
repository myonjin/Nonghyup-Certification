import { getCert, type Cert } from "./catalog";

// 10 points = Lv 100, so 0.5 points = 5 levels.
export const MAX_POINTS = 10;
export const MAX_LEVEL = 100;
export const LEVELS_PER_POINT = 10;
// The progress track has 20 steps: one per 0.5 points (5 levels).
export const TRACK_STEPS = 20;

export type Standing = {
  counted: Cert[]; // certs that contribute points
  shadowed: Cert[]; // held, but a higher grade of the same family is also held
  rawPoints: number; // before the cap
  points: number; // capped at MAX_POINTS
  level: number; // 0..100
};

function uniqueCerts(ids: readonly string[]): Cert[] {
  const seen = new Set<string>();
  const out: Cert[] = [];
  for (const id of ids) {
    const cert = getCert(id);
    if (!cert || seen.has(id)) continue;
    seen.add(id);
    out.push(cert);
  }
  return out;
}

export function levelFromPoints(points: number): number {
  const capped = Math.max(0, Math.min(MAX_POINTS, points));
  return Math.round(capped * LEVELS_PER_POINT);
}

export function computeStanding(ownedIds: readonly string[]): Standing {
  const certs = uniqueCerts(ownedIds);
  const bestInFamily = new Map<string, Cert>();
  for (const cert of certs) {
    if (!cert.family) continue;
    const best = bestInFamily.get(cert.family);
    if (!best || cert.points > best.points) bestInFamily.set(cert.family, cert);
  }
  const counted: Cert[] = [];
  const shadowed: Cert[] = [];
  for (const cert of certs) {
    if (cert.family && bestInFamily.get(cert.family) !== cert) shadowed.push(cert);
    else counted.push(cert);
  }
  const rawPoints = counted.reduce((sum, c) => sum + c.points, 0);
  const points = Math.min(MAX_POINTS, rawPoints);
  return { counted, shadowed, rawPoints, points, level: levelFromPoints(points) };
}

export type GainReason =
  | "owned" // already held
  | "shadowed" // a higher grade of the same family is held
  | "capped" // already at the 10-point cap
  | "upgrade" // replaces a lower grade of the same family
  | "partial" // cut short by the cap
  | "full";

export type Gain = {
  points: number;
  levels: number;
  reason: GainReason;
  replaces?: Cert; // the lower grade this cert would replace
};

// What a person would gain by acquiring `certId` on top of what they hold.
export function computeGain(ownedIds: readonly string[], certId: string): Gain {
  const cert = getCert(certId);
  if (!cert) return { points: 0, levels: 0, reason: "capped" };
  if (ownedIds.includes(certId)) return { points: 0, levels: 0, reason: "owned" };

  const before = computeStanding(ownedIds);
  const after = computeStanding([...ownedIds, certId]);
  const points = after.points - before.points;
  const levels = after.level - before.level;
  const rawDelta = after.rawPoints - before.rawPoints;

  if (rawDelta === 0) return { points: 0, levels: 0, reason: "shadowed" };
  if (points === 0) return { points: 0, levels: 0, reason: "capped" };

  const replaces = cert.family
    ? before.counted.find((c) => c.family === cert.family)
    : undefined;
  if (points < rawDelta) return { points, levels, reason: "partial", ...(replaces ? { replaces } : {}) };
  if (replaces) return { points, levels, reason: "upgrade", replaces };
  return { points, levels, reason: "full" };
}

export function formatPoints(points: number): string {
  return Number.isInteger(points) ? String(points) : points.toFixed(1);
}
