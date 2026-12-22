import { useSyncExternalStore } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { FREE_CATEGORIES } from "@/convex/lib/catalog.ts";
import { markEntrepreneurDevice, useAdminPassword } from "./admin-session.ts";

// Self-reported payment unlock persisted on this device (no automatic payment check).
const KEY = "ruta-local-unlocked";
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

function read() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function unlockAccess() {
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    // Storage unavailable: unlock only lasts for this session via listeners.
  }
  listeners.forEach((l) => l());
}

// Checkout started on this device, kept while the tourist is on Mercado Pago.
const PENDING_KEY = "mp-pending-checkout";
// Older pending checkouts are abandoned; stop watching them.
const PENDING_MAX_AGE_MS = 2 * 24 * 60 * 60 * 1000;

export function savePendingCheckout(checkoutId: string) {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify({ id: checkoutId, at: Date.now() }));
  } catch {
    // Storage unavailable: the return params still carry the checkout id.
  }
}

export function readPendingCheckout(): string | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" && parsed !== null &&
      "id" in parsed && typeof parsed.id === "string" &&
      "at" in parsed && typeof parsed.at === "number" &&
      Date.now() - parsed.at < PENDING_MAX_AGE_MS
    ) {
      return parsed.id;
    }
    localStorage.removeItem(PENDING_KEY);
    return null;
  } catch {
    return null;
  }
}

export function clearPendingCheckout() {
  try {
    localStorage.removeItem(PENDING_KEY);
  } catch {
    // Nothing to clear.
  }
}

// Email used to pay on this device (used later to restore access on other devices).
const SUBSCRIBER_KEY = "subscriber-email";

export function setSubscriberEmail(email: string) {
  try {
    localStorage.setItem(SUBSCRIBER_KEY, email);
  } catch {
    // Storage unavailable.
  }
  listeners.forEach((l) => l());
}

function readSubscriberEmail(): string | null {
  try {
    return localStorage.getItem(SUBSCRIBER_KEY);
  } catch {
    return null;
  }
}

export function useSubscriberEmail() {
  return useSyncExternalStore(subscribe, readSubscriberEmail, () => null);
}

// Entrepreneur email saved on this device after a successful whitelist check.
const ENTREPRENEUR_KEY = "entrepreneur-email";

function readEntrepreneurEmail(): string | null {
  try {
    return localStorage.getItem(ENTREPRENEUR_KEY);
  } catch {
    return null;
  }
}

export function setEntrepreneurEmail(email: string | null) {
  try {
    if (email) localStorage.setItem(ENTREPRENEUR_KEY, email);
    else localStorage.removeItem(ENTREPRENEUR_KEY);
  } catch {
    // Storage unavailable: access will need to be re-entered.
  }
  if (email) markEntrepreneurDevice();
  listeners.forEach((l) => l());
}

export function useEntrepreneurEmail() {
  return useSyncExternalStore(subscribe, readEntrepreneurEmail, () => null);
}

// Re-checked live so access ends as soon as the admin removes the email.
export function useEntrepreneurAccess() {
  const email = useEntrepreneurEmail();
  return useQuery(api.entrepreneurs.checkEmail, email ? { email } : "skip");
}

// Paid visitors, released entrepreneurs and the administrator get the full guide.
export function useUnlocked() {
  const paid = useSyncExternalStore(subscribe, read, () => false);
  const isAdmin = useAdminPassword() !== null;
  const entrepreneur = useEntrepreneurAccess()?.granted ?? false;
  return paid || isAdmin || entrepreneur;
}

// Some categories are open to everyone.
export function useCategoryUnlocked(categoryId: string) {
  const unlocked = useUnlocked();
  return unlocked || FREE_CATEGORIES.includes(categoryId);
}

export const PAYMENT_URL = "https://mpago.la/2bmWoM5";
// Separate constant so a dedicated link for foreign cards can be set later.
export const FOREIGN_PAYMENT_URL = PAYMENT_URL;
export const DONATION_URL = "https://link.mercadopago.cl/edicioneschakana2026";
