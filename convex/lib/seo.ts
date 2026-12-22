import type { MutationCtx } from "../_generated/server";

// Collapses repeated whitespace and trims.
export function cleanText(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

// Tidies keywords into "a, b, c" without blanks or case-insensitive repeats.
export function tidyKeywords(value: string): string {
  const seen = new Set<string>();
  return value
    .split(",")
    .map(cleanText)
    .filter((k) => {
      const id = k.toLowerCase();
      if (!k || seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .join(", ");
}

export type SeoTitleKind = "category" | "locality";

// Removes the Meta Title of a category or locality that no longer exists.
export async function deleteSeoTitle(ctx: MutationCtx, kind: SeoTitleKind, key: string) {
  const row = await ctx.db
    .query("seoTitles")
    .withIndex("by_kind_and_key", (q) => q.eq("kind", kind).eq("key", key))
    .unique();
  if (row) await ctx.db.delete("seoTitles", row._id);
}
