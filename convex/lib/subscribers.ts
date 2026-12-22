import type { MutationCtx } from "../_generated/server";

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Creates or refreshes the paid-email record that unlocks the guide.
// Existing device counts are kept so re-adding an email never resets its limit.
export async function upsertSubscriber(
  ctx: MutationCtx,
  fields: { email: string; paidAt: string; mpPaymentId: string; amount: number },
) {
  const existing = await ctx.db
    .query("subscribers")
    .withIndex("by_email", (q) => q.eq("email", fields.email))
    .unique();
  if (existing) {
    await ctx.db.patch("subscribers", existing._id, {
      paidAt: fields.paidAt,
      mpPaymentId: fields.mpPaymentId,
      amount: fields.amount,
    });
    return existing._id;
  }
  return await ctx.db.insert("subscribers", { ...fields, deviceCount: 0 });
}
