import { ConvexError, v } from "convex/values";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { adminPasswordArg, requireAdmin } from "./lib/admin.ts";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalize(email: string) {
  return email.trim().toLowerCase();
}

async function findEmail(ctx: QueryCtx, email: string) {
  return await ctx.db
    .query("entrepreneurEmails")
    .withIndex("by_email", (q) => q.eq("email", email))
    .first();
}

// Whitelist check: an email released by the admin unlocks browsing only.
// It never grants admin rights; admin functions still require the admin password.
export const checkEmail = query({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    const clean = normalize(email);
    if (!EMAIL_RE.test(clean)) return { email: clean, granted: false };
    return { email: clean, granted: (await findEmail(ctx, clean)) !== null };
  },
});

export const listEmails = query({
  args: adminPasswordArg,
  handler: async (ctx, { adminPassword }) => {
    requireAdmin(adminPassword);
    const rows = await ctx.db.query("entrepreneurEmails").order("desc").take(500);
    return rows.map((r) => ({ _id: r._id, email: r.email, _creationTime: r._creationTime }));
  },
});

export const addEmail = mutation({
  args: { email: v.string(), ...adminPasswordArg },
  handler: async (ctx, { email, adminPassword }) => {
    requireAdmin(adminPassword);
    const clean = normalize(email);
    if (!EMAIL_RE.test(clean)) throw new ConvexError({ code: "BAD_REQUEST", message: "Correo inválido" });
    if (await findEmail(ctx, clean)) {
      throw new ConvexError({ code: "CONFLICT", message: "Ese correo ya está liberado" });
    }
    return await ctx.db.insert("entrepreneurEmails", { email: clean });
  },
});

export const removeEmail = mutation({
  args: { id: v.id("entrepreneurEmails"), ...adminPasswordArg },
  handler: async (ctx, { id, adminPassword }) => {
    requireAdmin(adminPassword);
    await ctx.db.delete("entrepreneurEmails", id);
    return null;
  },
});
