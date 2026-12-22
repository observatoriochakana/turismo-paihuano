import { ConvexError, v } from "convex/values";
import { action, internalMutation, internalQuery, query, type ActionCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel.d.ts";
import { EMAIL_RE, upsertSubscriber } from "./lib/subscribers.ts";

const MP_API = "https://api.mercadopago.com";
// Price of the full guide in Chilean pesos.
export const GUIDE_PRICE_CLP = 2000;

function accessToken(): string | undefined {
  return process.env.MERCADOPAGO_ACCESS_TOKEN || undefined;
}

// Lets the paywall fall back to the plain payment link until the secret is set.
export const isConfigured = query({
  args: {},
  handler: async () => accessToken() !== undefined,
});

export const checkoutStatus = query({
  args: { checkoutId: v.string() },
  handler: async (ctx, { checkoutId }) => {
    const id = ctx.db.normalizeId("checkouts", checkoutId);
    if (!id) return null;
    const checkout = await ctx.db.get("checkouts", id);
    return checkout ? { status: checkout.status, email: checkout.email } : null;
  },
});

export const insertCheckout = internalMutation({
  args: { email: v.string(), amount: v.number() },
  handler: async (ctx, { email, amount }) =>
    await ctx.db.insert("checkouts", { email, amount, status: "pending", createdAt: new Date().toISOString() }),
});

// Idempotent: Mercado Pago may notify the same payment several times.
export const markApproved = internalMutation({
  args: { checkoutId: v.id("checkouts"), mpPaymentId: v.string(), amount: v.number(), paidOn: v.string() },
  handler: async (ctx, { checkoutId, mpPaymentId, amount, paidOn }) => {
    const checkout = await ctx.db.get("checkouts", checkoutId);
    if (!checkout || checkout.status === "approved") return null;
    await ctx.db.patch("checkouts", checkoutId, { status: "approved", mpPaymentId });

    const paidAt = new Date().toISOString();
    await upsertSubscriber(ctx, { email: checkout.email, paidAt, mpPaymentId, amount });
    await ctx.db.insert("payments", {
      kind: "subscription",
      amount: Math.round(amount),
      email: checkout.email,
      paidOn,
      note: `Mercado Pago #${mpPaymentId}`,
    });
    return null;
  },
});

export const createCheckout = action({
  args: { email: v.string(), returnUrl: v.string() },
  handler: async (ctx, args): Promise<{ checkoutId: Id<"checkouts">; initPoint: string }> => {
    const token = accessToken();
    if (!token) throw new ConvexError({ code: "NOT_IMPLEMENTED", message: "Pago automático no configurado" });
    const email = args.email.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) throw new ConvexError({ code: "BAD_REQUEST", message: "Correo inválido" });
    const returnUrl = new URL(args.returnUrl);
    if (returnUrl.protocol !== "https:" && returnUrl.hostname !== "localhost") {
      throw new ConvexError({ code: "BAD_REQUEST", message: "URL de retorno inválida" });
    }

    const checkoutId = await ctx.runMutation(internal.mercadopago.insertCheckout, { email, amount: GUIDE_PRICE_CLP });
    const back = returnUrl.toString();
    const res = await fetch(`${MP_API}/checkout/preferences`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [
          {
            id: "guia-completa",
            title: "Ruta Local Paihuano - Guía completa",
            quantity: 1,
            unit_price: GUIDE_PRICE_CLP,
            currency_id: "CLP",
          },
        ],
        payer: { email },
        external_reference: checkoutId,
        back_urls: { success: back, pending: back, failure: back },
        auto_return: "approved",
        notification_url: `${process.env.CONVEX_SITE_URL}/mercadopago-webhook`,
        statement_descriptor: "RUTA LOCAL",
      }),
    });
    if (!res.ok) {
      console.error("Mercado Pago preference error", res.status, await res.text());
      throw new ConvexError({ code: "EXTERNAL_SERVICE_ERROR", message: "No se pudo iniciar el pago" });
    }
    const pref: { init_point?: string } = await res.json();
    if (!pref.init_point) throw new ConvexError({ code: "EXTERNAL_SERVICE_ERROR", message: "No se pudo iniciar el pago" });
    return { checkoutId, initPoint: pref.init_point };
  },
});

type MpPayment = {
  id: number;
  status: string;
  external_reference?: string | null;
  transaction_amount?: number;
  date_approved?: string | null;
};

// Chile calendar day for the Finanzas log.
function chileDay(iso: string | null | undefined): string {
  const date = iso ? new Date(iso) : new Date();
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(date);
}

// Always re-reads the payment from Mercado Pago so forged notifications cannot unlock anything.
export async function confirmPayment(ctx: ActionCtx, paymentId: string): Promise<boolean> {
  const token = accessToken();
  if (!token || !/^\d+$/.test(paymentId)) return false;
  const res = await fetch(`${MP_API}/v1/payments/${paymentId}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    console.error("Mercado Pago payment lookup failed", res.status);
    return false;
  }
  const payment: MpPayment = await res.json();
  if (payment.status !== "approved" || !payment.external_reference) return false;
  const checkoutId = await ctx.runQuery(internal.mercadopago.resolveCheckoutId, { raw: payment.external_reference });
  if (!checkoutId) return false;
  await ctx.runMutation(internal.mercadopago.markApproved, {
    checkoutId,
    mpPaymentId: String(payment.id),
    amount: payment.transaction_amount ?? GUIDE_PRICE_CLP,
    paidOn: chileDay(payment.date_approved),
  });
  return true;
}

export const resolveCheckoutId = internalQuery({
  args: { raw: v.string() },
  handler: async (ctx, { raw }) => ctx.db.normalizeId("checkouts", raw),
});

// Called when the tourist lands back in the app, so unlocking doesn't wait for the webhook.
export const verifyReturn = action({
  args: { paymentId: v.string() },
  handler: async (ctx, { paymentId }): Promise<boolean> => await confirmPayment(ctx, paymentId),
});
