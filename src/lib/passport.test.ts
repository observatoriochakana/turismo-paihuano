import { describe, expect, it } from "vitest";
import { checkStamp, passportProgress } from "./passport.ts";

const plaza = { lat: -30.0316, lng: -70.5167 };

describe("checkStamp", () => {
  it("accepts a visitor within 100 m", () => {
    // ~55 m north
    expect(checkStamp({ lat: plaza.lat + 0.0005, lng: plaza.lng }, plaza)).toEqual({ ok: true });
  });

  it("rejects a visitor farther than 100 m and reports the distance", () => {
    // ~222 m north
    const result = checkStamp({ lat: plaza.lat + 0.002, lng: plaza.lng }, plaza);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.meters).toBeGreaterThan(200);
  });
});

describe("passportProgress", () => {
  it("counts only stamped places that have a map pin", () => {
    const places = [
      { _id: "a", location: plaza },
      { _id: "b", location: plaza },
      { _id: "c" },
    ];
    expect(passportProgress({ a: "2026-10-29T12:00:00Z", c: "2026-10-29T12:00:00Z", gone: "x" }, places)).toEqual({
      done: 1,
      total: 2,
      pct: 50,
    });
  });

  it("handles an empty guide", () => {
    expect(passportProgress({}, [])).toEqual({ done: 0, total: 0, pct: 0 });
  });
});
