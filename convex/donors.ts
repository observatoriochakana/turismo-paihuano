import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { adminPasswordArg, requireAdmin } from "./lib/admin.ts";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Public: called after a visitor donates via Mercado Pago.
export const register = mutation({
  args: { name: v.string(), email: v.string() },
  handler: async (ctx, { name, email }) => {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2 || cleanName.length > 60) {
      throw new ConvexError({ code: "BAD_REQUEST", message: "Ingresa un nombre válido" });
    }
    if (!EMAIL_RE.test(cleanEmail) || cleanEmail.length > 120) {
      throw new ConvexError({ code: "BAD_REQUEST", message: "Ingresa un correo válido" });
    }
    await ctx.db.insert("donors", { name: cleanName, email: cleanEmail, hidden: false });
    return null;
  },
});

// Public wall: names only, never email or amounts.
export const wall = query({
  args: {},
  handler: async (ctx) => {
    const donors = await ctx.db
      .query("donors")
      .withIndex("by_hidden", (q) => q.eq("hidden", false))
      .order("desc")
      .take(300);
    return donors.map((d) => ({ _id: d._id, name: d.name }));
  },
});

export const listForAdmin = query({
  args: adminPasswordArg,
  handler: async (ctx, { adminPassword }) => {
    requireAdmin(adminPassword);
    return await ctx.db.query("donors").order("desc").take(300);
  },
});

export const setHidden = mutation({
  args: { id: v.id("donors"), hidden: v.boolean(), ...adminPasswordArg },
  handler: async (ctx, { id, hidden, adminPassword }) => {
    requireAdmin(adminPassword);
    const donor = await ctx.db.get("donors", id);
    if (!donor) throw new ConvexError({ code: "NOT_FOUND", message: "No encontrado" });
    await ctx.db.patch("donors", id, { hidden });
    return null;
  },
});
