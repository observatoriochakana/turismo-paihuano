import { useEffect, useSyncExternalStore } from "react";
import { useConvex } from "convex/react";
import type { ConvexReactClient } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { useUnlocked } from "./access.ts";
import { useOnline, useSavedGuide, type GuideBusiness } from "./offline-cache.ts";

// Premium offline pack: full-size photos, reviews and the app screens, downloaded
// only for visitors with the guide unlocked so it works without signal (Alcohuaz, Cochiguaz).

// Must match PREMIUM_CACHE in public/sw.js (served there when offline).
const PREMIUM_CACHE = "premium-pack-v1";
// Must match CACHE_NAME in public/sw.js. The app shell is stored under "/".
const APP_CACHE = "app-assets-v1";
const REVIEWS_KEY = "offline-reviews-v1";
const READY_KEY = "premium-pack-synced";
export const HERO_IMAGE =
  "https://hercules-cdn.com/cdn-cgi/image/w=2048,quality=85,fit=scale-down,format=auto/file_vRbxG85S53tHU4En7f7wfghc";

export type SavedReview = FunctionReturnType<typeof api.reviews.listPublic>[number];
type SavedReviews = Record<string, SavedReview[]>;

export type PackState =
  | { status: "idle" }
  | { status: "downloading"; done: number; total: number }
  | { status: "error" };

// ---- Store ---------------------------------------------------------------

const listeners = new Set<() => void>();
let state: PackState = { status: "idle" };
const emit = () => listeners.forEach((l) => l());
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
function setState(next: PackState) {
  state = next;
  emit();
}

function readSyncedAt() {
  try {
    return localStorage.getItem(READY_KEY);
  } catch {
    return null;
  }
}

let reviewsSnapshot: { raw: string | null; data: SavedReviews } = { raw: null, data: {} };
function readReviews(): SavedReviews {
  let raw: string | null;
  try {
    raw = localStorage.getItem(REVIEWS_KEY);
  } catch {
    return reviewsSnapshot.data;
  }
  if (raw !== reviewsSnapshot.raw) {
    try {
      reviewsSnapshot = { raw, data: raw ? (JSON.parse(raw) as SavedReviews) : {} };
    } catch {
      reviewsSnapshot = { raw, data: {} };
    }
  }
  return reviewsSnapshot.data;
}

export function usePackState() {
  const current = useSyncExternalStore(subscribe, () => state, () => state);
  const syncedAt = useSyncExternalStore(subscribe, readSyncedAt, () => null);
  return { ...current, syncedAt };
}

// Saved reviews of one business, used when the live query cannot answer offline.
export function useSavedReviews(businessId: string) {
  return useSyncExternalStore(subscribe, readReviews, () => ({}) as SavedReviews)[businessId];
}

// Full photos can be shown offline once the pack finished at least once.
export function usePremiumReady() {
  const unlocked = useUnlocked();
  const { syncedAt } = usePackState();
  return unlocked && syncedAt !== null;
}

// ---- Download --------------------------------------------------------------

async function cachePhotos(urls: string[], onStep: () => void) {
  const cache = await caches.open(PREMIUM_CACHE);
  const existing = await cache.keys();
  const wanted = new Set(urls);
  // Drop photos that were replaced or belong to removed businesses.
  await Promise.all(existing.filter((r) => !wanted.has(r.url)).map((r) => cache.delete(r)));
  const have = new Set(existing.map((r) => r.url));
  let failed = 0;
  for (const url of urls) {
    if (!have.has(url)) {
      try {
        await cache.add(url);
      } catch {
        failed++;
      }
    }
    onStep();
  }
  return failed;
}

// Stores the app shell and the scripts/styles already loaded, so every screen opens offline.
async function cacheAppShell() {
  const cache = await caches.open(APP_CACHE);
  const assets = performance
    .getEntriesByType("resource")
    .map((e) => e.name)
    .filter((u) => u.startsWith(`${location.origin}/assets/`));
  await Promise.allSettled([cache.add("/"), ...assets.map((u) => cache.add(u))]);
}

async function downloadReviews(convex: ConvexReactClient, guide: GuideBusiness[], onStep: () => void) {
  const all: SavedReviews = {};
  for (const b of guide) {
    all[b._id] = await convex.query(api.reviews.listPublic, { businessId: b._id as Id<"businesses"> });
    onStep();
  }
  localStorage.setItem(REVIEWS_KEY, JSON.stringify(all));
}

let running = false;
let lastRunGuide: GuideBusiness[] | null = null;

export async function downloadPack(convex: ConvexReactClient, guide: GuideBusiness[]) {
  if (running || !("caches" in window)) return;
  running = true;
  lastRunGuide = guide;
  const photos = [HERO_IMAGE, ...guide.flatMap((b) => b.photoUrls)];
  const total = photos.length + guide.length;
  let done = 0;
  const step = () => setState({ status: "downloading", done: ++done, total });
  setState({ status: "downloading", done, total });
  try {
    await cacheAppShell();
    await downloadReviews(convex, guide, step);
    const failed = await cachePhotos(photos, step);
    // A few missing photos still leave a usable guide; many means the signal dropped.
    if (failed > photos.length / 2) throw new Error("photos");
    localStorage.setItem(READY_KEY, new Date().toISOString());
    setState({ status: "idle" });
  } catch {
    setState({ status: "error" });
  } finally {
    running = false;
  }
}

// Runs once per session (and after unlocking) while there is signal.
export function usePremiumPackSync() {
  const convex = useConvex();
  const unlocked = useUnlocked();
  const online = useOnline();
  const guide = useSavedGuide();

  useEffect(() => {
    if (!unlocked || !online || !guide || guide === lastRunGuide) return;
    // Only the first guide of the session triggers a download; later refreshes wait for the next visit.
    if (lastRunGuide !== null && readSyncedAt() !== null) return;
    void downloadPack(convex, guide);
  }, [convex, unlocked, online, guide]);
}
