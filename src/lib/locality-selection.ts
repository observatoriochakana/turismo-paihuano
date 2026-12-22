import { useSyncExternalStore } from "react";

// The tourist's chosen locality, shared by the home page and every category so
// the choice survives switching categories. Session-scoped: a new visit starts
// on "Todas las localidades".
const KEY = "selected-locality";
const listeners = new Set<() => void>();

function read(): string | null {
  try {
    // Any non-empty value: the admin-managed list may include new localities.
    return sessionStorage.getItem(KEY) || null;
  } catch {
    return null;
  }
}

function write(value: string | null) {
  try {
    if (value) sessionStorage.setItem(KEY, value);
    else sessionStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the choice simply won't persist.
  }
  listeners.forEach((l) => l());
}

export function useSelectedLocality() {
  const locality = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => null,
  );
  return [locality, write] as const;
}
