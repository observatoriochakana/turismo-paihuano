export type PaymentKind = "subscription" | "donation";

export const KIND_LABELS: Record<PaymentKind, string> = {
  subscription: "Suscripción",
  donation: "Donación",
};
