// Moon phase computed on the device (works offline, no API needed).
const SYNODIC_MONTH = 29.530588853;
// Reference new moon: 2000-01-06 18:14 UTC.
const KNOWN_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
const DAY_MS = 86400000;

export type MoonPhase = {
  // Days since the last new moon (0 – 29.53).
  age: number;
  // Lit fraction of the disc (0 – 1).
  illumination: number;
  waxing: boolean;
  name: string;
};

const NAMES = [
  "Luna nueva",
  "Luna creciente",
  "Cuarto creciente",
  "Gibosa creciente",
  "Luna llena",
  "Gibosa menguante",
  "Cuarto menguante",
  "Luna menguante",
] as const;

export function moonPhase(date: Date): MoonPhase {
  const days = (date.getTime() - KNOWN_NEW_MOON) / DAY_MS;
  const age = ((days % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
  const fraction = age / SYNODIC_MONTH;
  const illumination = (1 - Math.cos(2 * Math.PI * fraction)) / 2;
  // Eight equal slices centred on each principal phase.
  const name = NAMES[Math.round(fraction * 8) % 8];
  return { age, illumination, waxing: fraction < 0.5, name };
}

// "Tonight" = 23:00 local time today, the usual stargazing hour.
export function tonight(now = new Date()) {
  const d = new Date(now);
  d.setHours(23, 0, 0, 0);
  return d;
}
