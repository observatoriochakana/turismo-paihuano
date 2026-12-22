import { useSyncExternalStore } from "react";
import { distanceKm, type Coords } from "@/lib/geo.ts";

// "Pasaporte del Elqui": stamps live on the device (no sign-in needed, works without signal).
const PASSPORT_KEY = "pasaporte-elqui-v1";
export const STAMP_RADIUS_M = 100;

export type Stamps = Record<string, string>; // business id -> ISO time of the stamp

export type StampCheck = { ok: true } | { ok: false; meters: number };

// Pure check, kept separate so it can be unit tested.
export function checkStamp(user: Coords, target: Coords): StampCheck {
  const meters = Math.round(distanceKm(user, target) * 1000);
  return meters <= STAMP_RADIUS_M ? { ok: true } : { ok: false, meters };
}

// Only stamps for places still in the guide with a map pin count toward progress.
export function passportProgress(stamps: Stamps, places: { _id: string; location?: Coords }[]) {
  const pinned = places.filter((p) => p.location);
  const done = pinned.filter((p) => stamps[p._id]).length;
  return { done, total: pinned.length, pct: pinned.length ? Math.round((done / pinned.length) * 100) : 0 };
}

const EMPTY: Stamps = {};
const listeners = new Set<() => void>();
let snapshot: { raw: string | null; data: Stamps } = { raw: null, data: EMPTY };

function readStamps(): Stamps {
  let raw: string | null;
  try {
    raw = localStorage.getItem(PASSPORT_KEY);
  } catch {
    return snapshot.data;
  }
  if (raw !== snapshot.raw) {
    try {
      const parsed: unknown = raw ? JSON.parse(raw) : EMPTY;
      snapshot = { raw, data: parsed && typeof parsed === "object" ? (parsed as Stamps) : EMPTY };
    } catch {
      snapshot = { raw, data: EMPTY };
    }
  }
  return snapshot.data;
}

export function saveStamp(id: string) {
  const next = { ...readStamps(), [id]: new Date().toISOString() };
  try {
    localStorage.setItem(PASSPORT_KEY, JSON.stringify(next));
  } catch {
    // Storage blocked: nothing else to do.
  }
  listeners.forEach((l) => l());
}

export function useStamps(): Stamps {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    readStamps,
    () => EMPTY,
  );
}
