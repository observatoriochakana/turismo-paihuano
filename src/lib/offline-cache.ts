import { useEffect, useSyncExternalStore } from "react";
import { useConvex } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api.js";

export type GuideBusiness = FunctionReturnType<typeof api.businesses.listPublic>[number];

const GUIDE_KEY = "offline-guide-v1";
const SYNC_KEY = "offline-guide-synced";
// Only light thumbnails are stored for offline use, never the original photos.
export const THUMB_CACHE = "guide-thumbs-v1";

// ---- Online status -------------------------------------------------------

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useOnline() {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}

// ---- Saved guide (localStorage) -----------------------------------------

const listeners = new Set<() => void>();
let snapshot: { raw: string | null; data: GuideBusiness[] | null } = { raw: null, data: null };

function readGuide(): GuideBusiness[] | null {
  let raw: string | null;
  try {
    raw = localStorage.getItem(GUIDE_KEY);
  } catch {
    return null;
  }
  if (raw !== snapshot.raw) {
    try {
      snapshot = { raw, data: raw ? (JSON.parse(raw) as GuideBusiness[]) : null };
    } catch {
      snapshot = { raw, data: null };
    }
  }
  return snapshot.data;
}

function saveGuide(data: GuideBusiness[]) {
  try {
    localStorage.setItem(GUIDE_KEY, JSON.stringify(data));
    localStorage.setItem(SYNC_KEY, new Date().toISOString());
  } catch {
    // Storage full or blocked: the app still works online.
  }
  listeners.forEach((l) => l());
}

export function useSavedGuide() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    readGuide,
    () => null,
  );
}

// Live data first; while it loads or when there is no signal, use the saved copy.
export function withFallback<T>(live: T | undefined, saved: T | undefined) {
  return live !== undefined ? live : saved;
}

// ---- Thumbnails (Cache Storage, read by the service worker offline) ------

async function cacheThumbnails(guide: GuideBusiness[]) {
  if (!("caches" in window)) return;
  const urls = new Set(guide.map((b) => b.thumbUrl).filter((u): u is string => !!u));
  const cache = await caches.open(THUMB_CACHE);
  const existing = await cache.keys();
  // Drop thumbnails of businesses that changed or were removed.
  await Promise.all(existing.filter((r) => !urls.has(r.url)).map((r) => cache.delete(r)));
  const have = new Set(existing.map((r) => r.url));
  await Promise.allSettled([...urls].filter((u) => !have.has(u)).map((u) => cache.add(u)));
}

// Downloads the whole public guide once per session (and again when the signal
// returns) so fichas, contacts and locations are available offline.
export function useGuideSync() {
  const convex = useConvex();
  const online = useOnline();

  useEffect(() => {
    if (!online) return;
    let cancelled = false;
    const sync = async () => {
      try {
        const guide = await convex.query(api.businesses.listPublic, {});
        if (cancelled) return;
        saveGuide(guide);
        await cacheThumbnails(guide);
      } catch {
        // Next attempt happens on reconnect or next visit.
      }
    };
    void sync();
    return () => {
      cancelled = true;
    };
  }, [convex, online]);
}
