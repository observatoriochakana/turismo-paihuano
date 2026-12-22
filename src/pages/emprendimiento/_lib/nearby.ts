type Item = { _id: string; category: string; avgRating: number; ratingCount: number };

// Picks related businesses for internal links: never the current one, one per
// other category first (best rated), then more from any category, up to `max`.
export function pickNearby<T extends Item>(list: T[], current: { id: string; category: string }, max: number): T[] {
  const ranked = list
    .filter((b) => b._id !== current.id)
    .sort((a, b) => b.avgRating - a.avgRating || b.ratingCount - a.ratingCount);
  const picked: T[] = [];
  const seen = new Set<string>([current.category]);
  for (const b of ranked) {
    if (picked.length >= max) break;
    if (!seen.has(b.category)) {
      seen.add(b.category);
      picked.push(b);
    }
  }
  for (const b of ranked) {
    if (picked.length >= max) break;
    if (!picked.includes(b)) picked.push(b);
  }
  return picked;
}
