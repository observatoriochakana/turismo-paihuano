import { v } from "convex/values";
import type { QueryCtx } from "../_generated/server";

// Visitor who unlocked the guide with an email (paid subscriber or released
// entrepreneur) and likes without signing in.
export const guestValidator = v.optional(v.object({ email: v.string(), deviceId: v.string() }));
export type Guest = { email: string; deviceId: string } | undefined;

// Who is liking: the signed-in account, or the verified unlock email. Null = nobody.
// A subscriber email only counts from a device it unlocked (proof the visitor owns it),
// so typing someone else's email is not enough.
export async function resolveLiker(ctx: QueryCtx, guest: Guest): Promise<string | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (identity) return identity.tokenIdentifier;
  if (!guest) return null;
  const email = guest.email.trim().toLowerCase();
  if (!email) return null;

  const subscriber = await ctx.db
    .query("subscribers")
    .withIndex("by_email", (q) => q.eq("email", email))
    .unique();
  if (subscriber) {
    const device = await ctx.db
      .query("subscriberDevices")
      .withIndex("by_subscriber_and_device", (q) =>
        q.eq("subscriberId", subscriber._id).eq("deviceId", guest.deviceId),
      )
      .unique();
    if (device) return `email:${email}`;
  }
  // Released entrepreneurs unlock with the email alone (same rule as browsing access).
  const entrepreneur = await ctx.db
    .query("entrepreneurEmails")
    .withIndex("by_email", (q) => q.eq("email", email))
    .first();
  return entrepreneur ? `email:${email}` : null;
}
