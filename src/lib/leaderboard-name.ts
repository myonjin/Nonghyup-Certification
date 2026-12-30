// Keep this preview consistent with private.mask_leaderboard_name in the database.
export function maskLeaderboardName(displayName: string): string | null {
  const name = displayName.trim();
  if (!/^[가-힣]{2,5}$/.test(name)) return null;
  return name.length === 2 ? name[0] + "*" : name[0] + "*".repeat(name.length - 2) + name.at(-1);
}

export function leaderboardLabel(entry: { alias: string; masked_name?: string | null }): string {
  // Only render a masked name returned by the server; keep unique anonymous aliases as row keys.
  return entry.masked_name && /^(?:[가-힣]\*|[가-힣]\*{1,3}[가-힣])$/.test(entry.masked_name)
    ? entry.masked_name
    : entry.alias;
}
