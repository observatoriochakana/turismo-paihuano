import { describe, expect, it } from "vitest";
import { pickFeatured } from "./featured.ts";
import { FALLBACK_CATALOG } from "./catalog.ts";

const b = (
  id: string,
  category: string,
  subcategory: string,
  views: number,
  created: number,
  avgRating = 0,
  ratingCount = 0,
) => ({ id, category, subcategory, views, avgRating, ratingCount, _creationTime: created });

const metrics = (x: ReturnType<typeof b>) => x;

describe("pickFeatured", () => {
  it("without ratings: one per subcategory, most viewed first, newest on ties", () => {
    const items = [
      b("cabin-old", "alojar", "Cabaña", 5, 1),
      b("cabin-new", "alojar", "Cabaña", 5, 2),
      b("hotel-low", "alojar", "Hotel", 1, 9),
      b("hotel-top", "alojar", "Hotel", 8, 3),
      b("astro", "hacer", "Astronomía", 0, 1),
    ];
    expect(pickFeatured(items, FALLBACK_CATALOG, metrics).map((x) => x.id)).toEqual(["hotel-top", "cabin-new", "astro"]);
  });

  it("puts the best rated first, then the most visited", () => {
    const items = [
      b("hotel-popular", "alojar", "Hotel", 100, 1),
      b("astro-rated", "hacer", "Astronomía", 2, 1, 4.9, 20),
      b("museo-rated", "visitar", "Museo", 50, 1, 4.9, 20),
    ];
    expect(pickFeatured(items, FALLBACK_CATALOG, metrics).map((x) => x.id)).toEqual(["museo-rated", "astro-rated", "hotel-popular"]);
  });

  it("picks the best rated business of a subcategory over the most visited", () => {
    const items = [b("visited", "alojar", "Hotel", 90, 1), b("rated", "alojar", "Hotel", 3, 1, 5, 10)];
    expect(pickFeatured(items, FALLBACK_CATALOG, metrics).map((x) => x.id)).toEqual(["rated"]);
  });

  it("ignores businesses with an unknown subcategory", () => {
    expect(pickFeatured([b("x", "alojar", "Castillo", 9, 1)], FALLBACK_CATALOG, metrics)).toEqual([]);
  });
});
