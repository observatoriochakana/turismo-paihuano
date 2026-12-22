import { describe, expect, it } from "vitest";
import { distanceKm, formatDistance, sortByDistance } from "./geo.ts";

const PAIHUANO = { lat: -30.03, lng: -70.52 };
const PISCO = { lat: -30.124, lng: -70.495 };
const ALCOHUAZ = { lat: -30.22, lng: -70.5 };

describe("distanceKm", () => {
  it("is zero for the same point and about 10 km Paihuano-Pisco Elqui", () => {
    expect(distanceKm(PAIHUANO, PAIHUANO)).toBe(0);
    const km = distanceKm(PAIHUANO, PISCO);
    expect(km).toBeGreaterThan(9);
    expect(km).toBeLessThan(12);
  });
});

describe("sortByDistance", () => {
  it("puts closest first and businesses without a pin last, keeping their order", () => {
    const items = [
      { id: "noPin1" },
      { id: "far", location: ALCOHUAZ },
      { id: "noPin2" },
      { id: "near", location: PISCO },
    ];
    const sorted = sortByDistance(items, PAIHUANO);
    expect(sorted.map((r) => r.item.id)).toEqual(["near", "far", "noPin1", "noPin2"]);
    expect(sorted[2].km).toBeNull();
  });
});

describe("formatDistance", () => {
  it("uses metres under 1 km and a comma decimal under 10 km", () => {
    expect(formatDistance(0.234)).toBe("230 m");
    expect(formatDistance(3.46)).toBe("3,5 km");
    expect(formatDistance(23.6)).toBe("24 km");
  });
});
