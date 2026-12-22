import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel.d.ts";

export async function getStats(ctx: QueryCtx, businessId: Id<"businesses">) {
  return await ctx.db
    .query("businessStats")
    .withIndex("by_business", (q) => q.eq("businessId", businessId))
    .unique();
}

type StatsDelta = { visits?: number; ratingSum?: number; ratingCount?: number; profileViews?: number };

export async function bumpStats(ctx: MutationCtx, businessId: Id<"businesses">, delta: StatsDelta) {
  const stats = await getStats(ctx, businessId);
  if (!stats) {
    await ctx.db.insert("businessStats", {
      businessId,
      visits: delta.visits ?? 0,
      ratingSum: delta.ratingSum ?? 0,
      ratingCount: delta.ratingCount ?? 0,
      profileViews: delta.profileViews ?? 0,
    });
    return;
  }
  await ctx.db.patch("businessStats", stats._id, {
    visits: stats.visits + (delta.visits ?? 0),
    ratingSum: stats.ratingSum + (delta.ratingSum ?? 0),
    ratingCount: stats.ratingCount + (delta.ratingCount ?? 0),
    profileViews: (stats.profileViews ?? 0) + (delta.profileViews ?? 0),
  });
}
