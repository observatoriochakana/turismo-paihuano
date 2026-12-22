import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel.d.ts";
import { internal } from "./_generated/api";
import { isVisible, publicView } from "./businesses.ts";
import { guestValidator, resolveLiker, type Guest } from "./lib/likers.ts";

export const MAX_ROUTE_ITEMS = 100;
const DELETE_BATCH = 200;

// Route owner: the signed-in account or the verified unlock email (same rule as likes).
async function requireOwner(ctx: QueryCtx | MutationCtx, guest: Guest): Promise<string> {
  const owner = await resolveLiker(ctx, guest);
  if (!owner)
    throw new ConvexError({
      code: "UNAUTHENTICATED",
      message: "Desbloquea la guía con tu correo o inicia sesión para usar Mi recorrido",
    });
  return owner;
}

// Whether the current visitor saved this business. Null when they have no access.
export const isSaved = query({
  args: { businessId: v.id("businesses"), guest: guestValidator },
  handler: async (ctx, { businessId, guest }) => {
    const owner = await resolveLiker(ctx, guest);
    if (!owner) return null;
    const item = await ctx.db
      .query("routeItems")
      .withIndex("by_user_and_business", (q) => q.eq("tokenIdentifier", owner).eq("businessId", businessId))
      .unique();
    return item !== null;
  },
});

// The visitor's saved businesses, newest first. Hidden or deleted ones are skipped.
// Null when they have no access (the page shows an invitation instead).
export const list = query({
  args: { guest: guestValidator },
  handler: async (ctx, { guest }) => {
    const owner = await resolveLiker(ctx, guest);
    if (!owner) return null;
    const items = await ctx.db
      .query("routeItems")
      .withIndex("by_user_and_business", (q) => q.eq("tokenIdentifier", owner))
      .take(MAX_ROUTE_ITEMS);
    items.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    const businesses = await Promise.all(items.map((i) => ctx.db.get("businesses", i.businessId)));
    const visible = businesses.filter((b): b is Doc<"businesses"> => b !== null && isVisible(b));
    return await Promise.all(visible.map((b) => publicView(ctx, b)));
  },
});

// Adds the business to the user's route, or removes it if already there.
export const toggle = mutation({
  args: { businessId: v.id("businesses"), guest: guestValidator },
  handler: async (ctx, { businessId, guest }) => {
    const owner = await requireOwner(ctx, guest);
    const existing = await ctx.db
      .query("routeItems")
      .withIndex("by_user_and_business", (q) => q.eq("tokenIdentifier", owner).eq("businessId", businessId))
      .unique();
    if (existing) {
      await ctx.db.delete("routeItems", existing._id);
      return false;
    }
    const business = await ctx.db.get("businesses", businessId);
    if (!business || !isVisible(business))
      throw new ConvexError({ code: "NOT_FOUND", message: "Emprendimiento no encontrado" });
    const saved = await ctx.db
      .query("routeItems")
      .withIndex("by_user_and_business", (q) => q.eq("tokenIdentifier", owner))
      .take(MAX_ROUTE_ITEMS);
    if (saved.length >= MAX_ROUTE_ITEMS)
      throw new ConvexError({ code: "BAD_REQUEST", message: `Tu recorrido admite hasta ${MAX_ROUTE_ITEMS} lugares` });
    await ctx.db.insert("routeItems", {
      tokenIdentifier: owner,
      businessId,
      addedAt: new Date().toISOString(),
    });
    return true;
  },
});

// "Vaciar mi recorrido". Bounded: a route never holds more than MAX_ROUTE_ITEMS.
export const clear = mutation({
  args: { guest: guestValidator },
  handler: async (ctx, { guest }) => {
    const owner = await requireOwner(ctx, guest);
    const items = await ctx.db
      .query("routeItems")
      .withIndex("by_user_and_business", (q) => q.eq("tokenIdentifier", owner))
      .take(MAX_ROUTE_ITEMS);
    await Promise.all(items.map((i) => ctx.db.delete("routeItems", i._id)));
    return null;
  },
});

// Called when a business is deleted; removes it from every route in batches.
export const deleteForBusiness = internalMutation({
  args: { businessId: v.id("businesses") },
  handler: async (ctx, { businessId }): Promise<null> => {
    const items = await ctx.db
      .query("routeItems")
      .withIndex("by_business", (q) => q.eq("businessId", businessId))
      .take(DELETE_BATCH);
    await Promise.all(items.map((i) => ctx.db.delete("routeItems", i._id)));
    if (items.length === DELETE_BATCH) {
      await ctx.scheduler.runAfter(0, internal.route.deleteForBusiness, { businessId });
    }
    return null;
  },
});
