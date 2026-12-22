import { ratingScore } from "@/convex/lib/rating.ts";

export { ratingScore };

// Highest rated first; places without reviews keep their original order at the end.
export function sortByRating<T extends { avgRating: number; ratingCount: number }>(items: T[]): T[] {
  return items
    .map((item, index) => ({ item, index, score: ratingScore(item.avgRating, item.ratingCount) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ item }) => item);
}
