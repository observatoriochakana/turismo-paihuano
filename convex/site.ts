import { v } from "convex/values";
import { mutation, query, type QueryCtx } from "./_generated/server";

const GLOBAL_KEY = "global";

async function getGlobal(ctx: QueryCtx) {
  return await ctx.db
    .query("siteStats")
    .withIndex("by_key", (q) => q.eq("key", GLOBAL_KEY))
    .unique();
}

export const totalVisits = query({
  args: {},
  handler: async (ctx) => {
    const row = await getGlobal(ctx);
    return row?.visits ?? 0;
  },
});

// Called once per browser session when the app opens.
export const recordVisit = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const row = await getGlobal(ctx);
    if (row) {
      await ctx.db.patch("siteStats", row._id, { visits: row.visits + 1 });
    } else {
      await ctx.db.insert("siteStats", { key: GLOBAL_KEY, visits: 1 });
    }
    return null;
  },
});
