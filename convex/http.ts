import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { confirmPayment } from "./mercadopago.ts";

const http = httpRouter();

type MpNotification = { type?: string; topic?: string; data?: { id?: string | number } };

// Mercado Pago sends either the new webhook format (type + data.id) or the legacy IPN format
// (?topic=payment&id=...). Only payment events matter; the payment is re-fetched before trusting it.
http.route({
  path: "/mercadopago-webhook",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    let body: MpNotification = {};
    try {
      body = await request.json();
    } catch {
      // Legacy notifications may have no JSON body.
    }
    const type = body.type ?? body.topic ?? url.searchParams.get("type") ?? url.searchParams.get("topic");
    const id = body.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id");
    if (type === "payment" && id !== null && id !== undefined) {
      await confirmPayment(ctx, String(id));
    }
    // Always 200 so Mercado Pago doesn't keep retrying non-payment events.
    return new Response(null, { status: 200 });
  }),
});

export default http;
