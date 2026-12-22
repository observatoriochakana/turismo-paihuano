import { useSyncExternalStore } from "react";

export type Coords = { lat: number; lng: number };

// Great-circle distance in kilometres (haversine formula).
export function distanceKm(a: Coords, b: Coords): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Closest first; businesses without a map pin keep their order at the end.
export function sortByDistance<T extends { location?: Coords }>(items: T[], origin: Coords) {
  return items
    .map((item, index) => ({ item, index, km: item.location ? distanceKm(origin, item.location) : null }))
    .sort((a, b) => {
      if (a.km === null || b.km === null) return a.km === null ? (b.km === null ? a.index - b.index : 1) : -1;
      return a.km - b.km;
    })
    .map(({ item, km }) => ({ item, km }));
}

export function formatDistance(km: number) {
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m`;
  return `${km < 10 ? km.toFixed(1).replace(".", ",") : Math.round(km)} km`;
}

// ---- Shared "Cerca de mí" state -----------------------------------------
// Kept in memory so the choice follows the tourist across categories during
// the visit, without asking for the location again on every page.

export type NearMeState =
  | { status: "off" }
  | { status: "locating" }
  | { status: "on"; coords: Coords }
  | { status: "denied" }
  | { status: "unavailable" }
  | { status: "error" };

let state: NearMeState = { status: "off" };
const listeners = new Set<() => void>();

function set(next: NearMeState) {
  state = next;
  listeners.forEach((l) => l());
}

function locate() {
  if (!("geolocation" in navigator)) return set({ status: "unavailable" });
  set({ status: "locating" });
  navigator.geolocation.getCurrentPosition(
    (pos) => set({ status: "on", coords: { lat: pos.coords.latitude, lng: pos.coords.longitude } }),
    (err) => set({ status: err.code === err.PERMISSION_DENIED ? "denied" : "error" }),
    // GPS works without mobile data; a recent fix is fine for sorting.
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 5 * 60 * 1000 },
  );
}

export function useNearMe() {
  const current = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => state,
  );
  return { state: current, locate, turnOff: () => set({ status: "off" }) };
}
