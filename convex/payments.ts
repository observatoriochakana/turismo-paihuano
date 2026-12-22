import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { adminPasswordArg, requireAdmin } from "./lib/admin.ts";
import { EMAIL_RE, upsertSubscriber } from "./lib/subscribers.ts";

const kindValidator = v.union(v.literal("subscription"), v.literal("donation"));

export const add = mutation({
  args: {
    kind: kindValidator,
    amount: v.number(),
    email: v.optional(v.string()),
    paidOn: v.string(),
    note: v.optional(v.string()),
    ...adminPasswordArg,
  },
  handler: async (ctx, { adminPassword, ...fields }) => {
    requireAdmin(adminPassword);
    if (!Number.isFinite(fields.amount) || fields.amount <= 0) {
      throw new ConvexError({ code: "BAD_REQUEST", message: "Ingresa un monto mayor a cero" });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.paidOn)) {
      throw new ConvexError({ code: "BAD_REQUEST", message: "Fecha inválida" });
    }
    const email = fields.email?.trim().toLowerCase() || undefined;
    const note = fields.note?.trim() || undefined;
    if (email && !EMAIL_RE.test(email)) {
      throw new ConvexError({ code: "BAD_REQUEST", message: "Correo inválido" });
    }
    const id = await ctx.db.insert("payments", { ...fields, amount: Math.round(fields.amount), email, note });
    // A subscription with an email also unlocks the guide for that email.
    if (fields.kind === "subscription" && email) {
      await upsertSubscriber(ctx, {
        email,
        paidAt: new Date().toISOString(),
        mpPaymentId: "manual",
        amount: Math.round(fields.amount),
      });
    }
    return id;
  },
});

export const remove = mutation({
  args: { id: v.id("payments"), ...adminPasswordArg },
  handler: async (ctx, { id, adminPassword }) => {
    requireAdmin(adminPassword);
    await ctx.db.delete("payments", id);
    return null;
  },
});

// Records of one calendar year (YYYY-MM-DD strings sort lexicographically).
export const listYear = query({
  args: { year: v.number(), ...adminPasswordArg },
  handler: async (ctx, { year, adminPassword }) => {
    requireAdmin(adminPassword);
    return await ctx.db
      .query("payments")
      .withIndex("by_paidOn", (q) => q.gte("paidOn", `${year}-01-01`).lt("paidOn", `${year + 1}-01-01`))
      .order("desc")
      .take(5000);
  },
});

// Totals per year across all records, for the yearly summary.
export const yearlyTotals = query({
  args: adminPasswordArg,
  handler: async (ctx, { adminPassword }) => {
    requireAdmin(adminPassword);
    const rows = await ctx.db.query("payments").withIndex("by_paidOn").take(8000);
    const byYear = new Map<number, { year: number; subscription: number; donation: number }>();
    for (const r of rows) {
      const year = Number(r.paidOn.slice(0, 4));
      const entry = byYear.get(year) ?? { year, subscription: 0, donation: 0 };
      entry[r.kind] += r.amount;
      byYear.set(year, entry);
    }
    return [...byYear.values()].sort((a, b) => b.year - a.year);
  },
});
