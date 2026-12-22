import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { mutation, query } from "./_generated/server";
import { adminPasswordArg, requireAdmin } from "./lib/admin.ts";
import { EMAIL_RE, upsertSubscriber } from "./lib/subscribers.ts";

// Admin-only live list of paying subscribers, newest payment first.
export const listForAdmin = query({
  args: { paginationOpts: paginationOptsValidator, ...adminPasswordArg },
  handler: async (ctx, { paginationOpts, adminPassword }) => {
    requireAdmin(adminPassword);
    return await ctx.db.query("subscribers").withIndex("by_paidAt").order("desc").paginate(paginationOpts);
  },
});

// Admin releases an email paid outside the app (transfer, cash...). With an amount
// above zero it is also recorded in Finanzas; zero means a courtesy unlock.
export const addForAdmin = mutation({
  args: { email: v.string(), amount: v.number(), paidOn: v.string(), ...adminPasswordArg },
  handler: async (ctx, { adminPassword, ...args }) => {
    requireAdmin(adminPassword);
    const email = args.email.trim().toLowerCase();
    if (!EMAIL_RE.test(email) || email.length > 120) {
      throw new ConvexError({ code: "BAD_REQUEST", message: "Ingresa un correo válido" });
    }
    if (!Number.isFinite(args.amount) || args.amount < 0) {
      throw new ConvexError({ code: "BAD_REQUEST", message: "Monto inválido" });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(args.paidOn)) {
      throw new ConvexError({ code: "BAD_REQUEST", message: "Fecha inválida" });
    }
    const amount = Math.round(args.amount);
    await upsertSubscriber(ctx, { email, paidAt: new Date().toISOString(), mpPaymentId: "manual", amount });
    if (amount > 0) {
      await ctx.db.insert("payments", { kind: "subscription", amount, email, paidOn: args.paidOn, note: "Agregado por admin" });
    }
    return null;
  },
});

// Revokes access for an email. Payment records in Finanzas are kept as history.
export const removeForAdmin = mutation({
  args: { id: v.id("subscribers"), ...adminPasswordArg },
  handler: async (ctx, { id, adminPassword }) => {
    requireAdmin(adminPassword);
    const subscriber = await ctx.db.get("subscribers", id);
    if (!subscriber) throw new ConvexError({ code: "NOT_FOUND", message: "Correo no encontrado" });
    // At most MAX_DEVICES rows per subscriber, so one bounded batch is enough.
    const devices = await ctx.db
      .query("subscriberDevices")
      .withIndex("by_subscriber_and_device", (q) => q.eq("subscriberId", id))
      .take(50);
    await Promise.all(devices.map((d) => ctx.db.delete("subscriberDevices", d._id)));
    await ctx.db.delete("subscribers", id);
    return null;
  },
});

export const MAX_DEVICES = 3;

export type ClaimResult =
  | { ok: true; email: string }
  | { ok: false; reason: "not_found" | "limit" | "invalid" };

// Unlocks a device with a paid email. A device already registered never counts again;
// a 4th distinct device is blocked (no reset, by design).
export const claimDevice = mutation({
  args: { email: v.string(), deviceId: v.string() },
  handler: async (ctx, args): Promise<ClaimResult> => {
    const email = args.email.trim().toLowerCase();
    if (!email || !/^[a-f0-9]{32,128}$/.test(args.deviceId)) return { ok: false, reason: "invalid" };

    const subscriber = await ctx.db
      .query("subscribers")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    if (!subscriber) return { ok: false, reason: "not_found" };

    const known = await ctx.db
      .query("subscriberDevices")
      .withIndex("by_subscriber_and_device", (q) =>
        q.eq("subscriberId", subscriber._id).eq("deviceId", args.deviceId),
      )
      .unique();
    if (known) return { ok: true, email };

    if (subscriber.deviceCount >= MAX_DEVICES) return { ok: false, reason: "limit" };
    await ctx.db.insert("subscriberDevices", {
      subscriberId: subscriber._id,
      deviceId: args.deviceId,
      addedAt: new Date().toISOString(),
    });
    await ctx.db.patch("subscribers", subscriber._id, { deviceCount: subscriber.deviceCount + 1 });
    return { ok: true, email };
  },
});
