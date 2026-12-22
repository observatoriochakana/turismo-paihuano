import { useSyncExternalStore } from "react";

// The admin password is kept only for the current browser session and sent with
// every admin request; the server validates it each time.
const KEY = "admin-password";
const listeners = new Set<() => void>();

function read(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function emit() {
  listeners.forEach((l) => l());
}

// Long-lived marker on this device so admin visits stay out of the metrics
// even after the session ends (e.g. browsing the public guide later).
const ADMIN_DEVICE_KEY = "admin-device";

export function isAdminDevice(): boolean {
  try {
    return read() !== null || localStorage.getItem(ADMIN_DEVICE_KEY) === "1";
  } catch {
    return read() !== null;
  }
}

// Long-lived marker for entrepreneurs who unlocked the guide with their released email.
const ENTREPRENEUR_DEVICE_KEY = "entrepreneur-device";

export function markEntrepreneurDevice() {
  try {
    localStorage.setItem(ENTREPRENEUR_DEVICE_KEY, "1");
  } catch {
    // Storage unavailable: the server-side check still filters signed-in entrepreneurs.
  }
}

// Only tourists count in the metrics: admin and entrepreneur devices are skipped.
export function isStaffDevice(): boolean {
  if (isAdminDevice()) return true;
  try {
    return localStorage.getItem(ENTREPRENEUR_DEVICE_KEY) === "1" || localStorage.getItem("entrepreneur-email") !== null;
  } catch {
    return false;
  }
}

export function setAdminPassword(password: string | null) {
  try {
    if (password) localStorage.setItem(ADMIN_DEVICE_KEY, "1");
    if (password) sessionStorage.setItem(KEY, password);
    else sessionStorage.removeItem(KEY);
  } catch {
    // Storage unavailable: the admin will need to re-enter the password.
  }
  emit();
}

export function useAdminPassword(): string | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => null,
  );
}

/** Returns the stored admin password; only call from screens shown after admin login. */
export function useRequiredAdminPassword(): string {
  return useAdminPassword() ?? "";
}
