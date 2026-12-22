import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel.d.ts";
import { internal } from "./_generated/api";
import { guestValidator, resolveLiker } from "./lib/likers";

export const BUSINESS_TARGET = "business";
const DELETE_BATCH = 200;

export type LikeState = { count: number; liked: boolean };

// Totals for the business and each of its photos, plus what the current visitor liked.
// Bounded: one business has at most 1 + 3 counters and 1 + 3 likes per user.
export const summary = query({
  args: { businessId: v.id("businesses"), guest: guestValidator },
  handler: async (ctx, { businessId, guest }) => {
    const liker = await resolveLiker(ctx, guest);
    const [counts, mine] = await Promise.all([
      ctx.db
        .query("likeCounts")
        .withIndex("by_business_and_target", (q) => q.eq("businessId", businessId))
        .take(20),
      liker
        ? ctx.db
            .query("likes")
            .withIndex("by_user_and_business_and_target", (q) =>
              q.eq("tokenIdentifier", liker).eq("businessId", businessId),
            )
            .take(20)
        : Promise.resolve([]),
    ]);
    const result: Record<string, LikeState> = {};
    for (const c of counts) result[c.target] = { count: c.count, liked: false };
    for (const l of mine) result[l.target] = { count: result[l.target]?.count ?? 1, liked: true };
    return result;
  },
});

async function bumpCount(ctx: MutationCtx, businessId: Id<"businesses">, target: string, delta: number) {
  const row = await ctx.db
    .query("likeCounts")
    .withIndex("by_business_and_target", (q) => q.eq("businessId", businessId).eq("target", target))
    .unique();
  if (!row) {
    await ctx.db.insert("likeCounts", { businessId, target, count: Math.max(0, delta) });
    return;
  }
  await ctx.db.patch("likeCounts", row._id, { count: Math.max(0, row.count + delta) });
}

// Likes or unlikes the business (target "business") or one of its photos. Open to
// signed-in users and to visitors who unlocked the guide with their email.
export const toggle = mutation({
  args: { businessId: v.id("businesses"), target: v.string(), guest: guestValidator },
  handler: async (ctx, { businessId, target, guest }) => {
    const liker = await resolveLiker(ctx, guest);
    if (!liker)
      throw new ConvexError({ code: "UNAUTHENTICATED", message: "Desbloquea la guía con tu correo o inicia sesión para dar me gusta" });
    const business = await ctx.db.get("businesses", businessId);
    if (!business || business.hidden || business.draft)
      throw new ConvexError({ code: "NOT_FOUND", message: "Emprendimiento no encontrado" });
    const isPhoto = business.photoIds.some((id) => id === target);
    if (target !== BUSINESS_TARGET && !isPhoto) throw new ConvexError({ code: "BAD_REQUEST", message: "Foto inválida" });

    const existing = await ctx.db
      .query("likes")
      .withIndex("by_user_and_business_and_target", (q) =>
        q.eq("tokenIdentifier", liker).eq("businessId", businessId).eq("target", target),
      )
      .unique();
    if (existing) {
      await ctx.db.delete("likes", existing._id);
      await bumpCount(ctx, businessId, target, -1);
      return false;
    }
    await ctx.db.insert("likes", { businessId, target, tokenIdentifier: liker });
    await bumpCount(ctx, businessId, target, 1);
    return true;
  },
});

// Called when a business is deleted; removes its likes in batches.
export const deleteForBusiness = internalMutation({
  args: { businessId: v.id("businesses") },
  handler: async (ctx, { businessId }): Promise<null> => {
    const counts = await ctx.db
      .query("likeCounts")
      .withIndex("by_business_and_target", (q) => q.eq("businessId", businessId))
      .take(20);
    await Promise.all(counts.map((c) => ctx.db.delete("likeCounts", c._id)));
    const likes = await ctx.db
      .query("likes")
      .withIndex("by_business", (q) => q.eq("businessId", businessId))
      .take(DELETE_BATCH);
    await Promise.all(likes.map((l) => ctx.db.delete("likes", l._id)));
    if (likes.length === DELETE_BATCH) {
      await ctx.scheduler.runAfter(0, internal.likes.deleteForBusiness, { businessId });
    }
    return null;
  },
});
