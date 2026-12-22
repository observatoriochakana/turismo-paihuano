import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel.d.ts";
import { bumpStats } from "./lib/stats.ts";
import { adminPasswordArg, requireAdmin } from "./lib/admin.ts";

export const MAX_REVIEW_LENGTH = 500;

async function requireIdentity(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new ConvexError({ code: "UNAUTHENTICATED", message: "Debes iniciar sesión para opinar" });
  }
  return identity;
}

function toPublic(r: { _id: Id<"reviews">; authorName: string; rating: number; text: string; createdAt: string }) {
  return { _id: r._id, authorName: r.authorName, rating: r.rating, text: r.text, createdAt: r.createdAt };
}

export const listPublic = query({
  args: { businessId: v.id("businesses") },
  handler: async (ctx, { businessId }) => {
    const reviews = await ctx.db
      .query("reviews")
      .withIndex("by_business_and_reported", (q) => q.eq("businessId", businessId).eq("reported", false))
      .order("desc")
      .take(100);
    return reviews.map(toPublic);
  },
});

export const myReview = query({
  args: { businessId: v.id("businesses") },
  handler: async (ctx, { businessId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    return await ctx.db
      .query("reviews")
      .withIndex("by_business_and_author", (q) =>
        q.eq("businessId", businessId).eq("authorTokenIdentifier", identity.tokenIdentifier),
      )
      .first();
  },
});

export const create = mutation({
  args: { businessId: v.id("businesses"), rating: v.number(), text: v.string() },
  handler: async (ctx, { businessId, rating, text }) => {
    const identity = await requireIdentity(ctx);
    const trimmed = text.trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new ConvexError({ code: "BAD_REQUEST", message: "Elige entre 1 y 5 estrellas" });
    }
    if (!trimmed || trimmed.length > MAX_REVIEW_LENGTH) {
      throw new ConvexError({ code: "BAD_REQUEST", message: "La reseña debe tener entre 1 y 500 caracteres" });
    }
    const business = await ctx.db.get("businesses", businessId);
    if (!business) throw new ConvexError({ code: "NOT_FOUND", message: "No encontrado" });
    const existing = await ctx.db
      .query("reviews")
      .withIndex("by_business_and_author", (q) =>
        q.eq("businessId", businessId).eq("authorTokenIdentifier", identity.tokenIdentifier),
      )
      .first();
    if (existing) throw new ConvexError({ code: "CONFLICT", message: "Ya dejaste una reseña aquí" });

    await ctx.db.insert("reviews", {
      businessId,
      authorTokenIdentifier: identity.tokenIdentifier,
      authorName: identity.name ?? identity.email?.split("@")[0] ?? "Turista",
      rating,
      text: trimmed,
      createdAt: new Date().toISOString(),
      reported: false,
    });
    await bumpStats(ctx, businessId, { ratingSum: rating, ratingCount: 1 });
    return null;
  },
});

export const listForOwner = query({
  args: { businessId: v.id("businesses"), ...adminPasswordArg },
  handler: async (ctx, { businessId, adminPassword }) => {
    requireAdmin(adminPassword);
    const [active, reported] = await Promise.all(
      [false, true].map((flag) =>
        ctx.db
          .query("reviews")
          .withIndex("by_business_and_reported", (q) => q.eq("businessId", businessId).eq("reported", flag))
          .order("desc")
          .take(100),
      ),
    );
    return [...active, ...reported].map((r) => ({ ...toPublic(r), reported: r.reported }));
  },
});

// Reported reviews are hidden from the public feed and excluded from the average.
export const setReported = mutation({
  args: { reviewId: v.id("reviews"), reported: v.boolean(), ...adminPasswordArg },
  handler: async (ctx, { reviewId, reported, adminPassword }) => {
    requireAdmin(adminPassword);
    const review = await ctx.db.get("reviews", reviewId);
    if (!review) throw new ConvexError({ code: "NOT_FOUND", message: "Reseña no encontrada" });
    if (review.reported === reported) return null;
    await ctx.db.patch("reviews", reviewId, { reported });
    const sign = reported ? -1 : 1;
    await bumpStats(ctx, review.businessId, { ratingSum: sign * review.rating, ratingCount: sign });
    return null;
  },
});
