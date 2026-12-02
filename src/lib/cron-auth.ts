import { createHash, timingSafeEqual } from "node:crypto";

// Vercel Cron sends "Authorization: Bearer <CRON_SECRET>". Hashing both sides gives
// equal-length buffers for a constant-time compare.
export function isAuthorizedCron(authorization: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 16 || !authorization) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(authorization), digest(`Bearer ${secret}`));
}
