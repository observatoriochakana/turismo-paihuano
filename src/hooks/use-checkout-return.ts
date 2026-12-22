import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAction, useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { api } from "@/convex/_generated/api.js";
import { getDeviceId } from "@/lib/device-id.ts";
import { clearPendingCheckout, readPendingCheckout, setSubscriberEmail, unlockAccess } from "@/lib/access.ts";

// Query params Mercado Pago appends to back_urls; removed once handled.
const MP_PARAMS = [
  "collection_id",
  "collection_status",
  "payment_id",
  "status",
  "external_reference",
  "payment_type",
  "merchant_order_id",
  "preference_id",
  "site_id",
  "processing_mode",
  "merchant_account_id",
];

// Unlocks the guide the moment the checkout is approved: either on return from Mercado Pago
// (verified right away) or whenever the webhook lands, via the reactive checkout status.
export function useCheckoutReturn() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const verify = useAction(api.mercadopago.verifyReturn);
  const claim = useMutation(api.subscribers.claimDevice);
  const [checkoutId] = useState(() => params.get("external_reference") ?? readPendingCheckout());
  const status = useQuery(api.mercadopago.checkoutStatus, checkoutId ? { checkoutId } : "skip");
  const done = useRef(false);

  // Runs once on load to consume the return params.
  useEffect(() => {
    if (!params.has("external_reference") && !params.has("payment_id")) return;
    const paymentId = params.get("payment_id") ?? params.get("collection_id");
    const mpStatus = params.get("status") ?? params.get("collection_status");
    if (paymentId && paymentId !== "null") verify({ paymentId }).catch(() => undefined);
    if (mpStatus === "rejected" || mpStatus === "null") {
      clearPendingCheckout();
      toast.error(t("checkout.failed"));
    } else if (mpStatus === "pending" || mpStatus === "in_process") {
      toast.info(t("checkout.pending"));
    }
    const next = new URLSearchParams(params);
    MP_PARAMS.forEach((p) => next.delete(p));
    setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (done.current || status?.status !== "approved") return;
    done.current = true;
    setSubscriberEmail(status.email);
    unlockAccess();
    clearPendingCheckout();
    toast.success(t("paywall.unlocked"));
    // The paying device is the first of the 3 allowed; unlock never waits on this.
    getDeviceId()
      .then((deviceId) => claim({ email: status.email, deviceId }))
      .catch(() => undefined);
  }, [status, t, claim]);
}
