import type { CatalogCategory } from "./catalog.ts";
import { ratingScore } from "./rating.ts";

type Rankable = { category: string; subcategory: string; _creationTime: number };
export type FeaturedMetrics = { avgRating: number; ratingCount: number; views: number };

// "Destacados": one business per subcategory. Best star rating wins, then most
// visits, then the newest. The final list uses the same order (rating, then
// visits); full ties keep catalog order.
export function pickFeatured<T extends Rankable>(
  items: T[],
  catalog: Pick<CatalogCategory, "slug" | "subcategories">[],
  metrics: (item: T) => FeaturedMetrics,
): T[] {
  const scored = new Map(
    items.map((item) => {
      const m = metrics(item);
      return [item, { score: ratingScore(m.avgRating, m.ratingCount), views: m.views }];
    }),
  );
  const byMerit = (a: T, b: T) => {
    const ma = scored.get(a)!;
    const mb = scored.get(b)!;
    return mb.score - ma.score || mb.views - ma.views;
  };

  const winners = catalog.flatMap((c) =>
    c.subcategories.flatMap((sub) => {
      const best = items
        .filter((b) => b.category === c.slug && b.subcategory === sub)
        .sort((a, b) => byMerit(a, b) || b._creationTime - a._creationTime)[0];
      return best ? [best] : [];
    }),
  );
  return winners.sort(byMerit);
}
