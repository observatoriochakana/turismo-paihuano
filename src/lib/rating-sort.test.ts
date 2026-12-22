import { describe, expect, it } from "vitest";
import { ratingScore, sortByRating } from "./rating-sort.ts";

const place = (id: string, avgRating: number, ratingCount: number) => ({ id, avgRating, ratingCount });

describe("sortByRating", () => {
  it("puts the highest rated places first", () => {
    const sorted = sortByRating([place("a", 3, 10), place("b", 4.9, 10), place("c", 4, 10)]);
    expect(sorted.map((p) => p.id)).toEqual(["b", "c", "a"]);
  });

  it("does not let a single 5-star review beat many strong reviews", () => {
    const sorted = sortByRating([place("one", 5, 1), place("many", 4.8, 30)]);
    expect(sorted[0].id).toBe("many");
  });

  it("sends places without reviews to the end in their original order", () => {
    const sorted = sortByRating([place("x", 0, 0), place("low", 2, 5), place("y", 0, 0)]);
    expect(sorted.map((p) => p.id)).toEqual(["low", "x", "y"]);
  });
});

describe("ratingScore", () => {
  it("is zero without reviews", () => {
    expect(ratingScore(0, 0)).toBe(0);
  });
});
