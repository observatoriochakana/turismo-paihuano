import { describe, expect, it } from "vitest";
import { moonPhase } from "./moon.ts";

describe("moonPhase", () => {
  it("detects a known new moon (2024-01-11 11:57 UTC)", () => {
    const p = moonPhase(new Date(Date.UTC(2024, 0, 11, 12)));
    expect(p.name).toBe("Luna nueva");
    expect(p.illumination).toBeLessThan(0.02);
  });

  it("detects a known full moon (2024-01-25 17:54 UTC)", () => {
    const p = moonPhase(new Date(Date.UTC(2024, 0, 25, 18)));
    expect(p.name).toBe("Luna llena");
    expect(p.illumination).toBeGreaterThan(0.98);
  });

  it("detects first quarter as waxing and half lit (2024-01-18 03:53 UTC)", () => {
    const p = moonPhase(new Date(Date.UTC(2024, 0, 18, 4)));
    expect(p.name).toBe("Cuarto creciente");
    expect(p.waxing).toBe(true);
    expect(p.illumination).toBeGreaterThan(0.4);
    expect(p.illumination).toBeLessThan(0.6);
  });
});
