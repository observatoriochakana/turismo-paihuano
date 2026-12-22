import { describe, expect, it } from "vitest";
import { breadcrumbSchema, faqPageSchema, lastUpdated, localBusinessSchema, type SeoBusiness } from "./structured-data.ts";
import { pickNearby } from "@/pages/emprendimiento/_lib/nearby.ts";

const base: SeoBusiness = {
  _id: "b1",
  _creationTime: Date.UTC(2026, 0, 2),
  name: "Cabañas El Molle",
  subtitle: "Descanso junto al río",
  description: "",
  category: "alojar",
  subcategory: "Cabaña",
  locality: "Alcohuaz",
  photoUrls: ["https://x/1.jpg"],
  languages: ["Español", "Inglés"],
  products: [{ name: "Noche", price: 40000 }, { name: "Semana", price: 200000 }, { name: "Tinaja" }],
  phone: "",
  whatsapp: "+56 9 1111 2222",
  email: "",
  website: "molle.cl",
  instagram: "@molle",
  location: { lat: -30.2, lng: -70.5 },
  summerHours: "9 a 21",
  winterHours: "",
  avgRating: 4.36,
  ratingCount: 3,
};
const opts = { origin: "https://app.test", lang: "es" as const, hoursLabels: { summer: "Verano", winter: "Invierno" } };

describe("localBusinessSchema", () => {
  it("maps the category to a specific type and builds geo, address and rating", () => {
    const ld = localBusinessSchema(base, opts);
    expect(ld["@type"]).toBe("LodgingBusiness");
    expect(ld.url).toBe("https://app.test/es/emprendimiento/b1");
    expect(ld.geo).toEqual({ "@type": "GeoCoordinates", latitude: -30.2, longitude: -70.5 });
    expect(ld.address).toMatchObject({ addressLocality: "Alcohuaz", addressCountry: "CL" });
    expect(ld.aggregateRating).toMatchObject({ ratingValue: 4.4, ratingCount: 3 });
    expect(ld.knowsLanguage).toEqual(["es", "en"]);
  });

  it("falls back to WhatsApp and the subtitle, and skips empty fields", () => {
    const ld = localBusinessSchema(base, opts);
    expect(ld.telephone).toBe("+56 9 1111 2222");
    expect(ld.description).toBe("Descanso junto al río");
    expect(ld.email).toBeUndefined();
    expect(ld.sameAs).toEqual(["https://molle.cl", "https://instagram.com/molle"]);
    expect(ld.additionalProperty).toEqual([{ "@type": "PropertyValue", name: "Verano", value: "9 a 21" }]);
  });

  it("omits rating, geo and contact data when missing", () => {
    const ld = localBusinessSchema(
      { ...base, ratingCount: 0, location: undefined, whatsapp: "", website: "", instagram: "", products: [] },
      opts,
    );
    expect(ld.aggregateRating).toBeUndefined();
    expect(ld.geo).toBeUndefined();
    expect(ld.telephone).toBeUndefined();
    expect(ld.sameAs).toBeUndefined();
    expect(ld.priceRange).toBeUndefined();
  });

  it("uses the creation date as dateModified on older records", () => {
    expect(lastUpdated(base)).toBe("2026-01-02T00:00:00.000Z");
    expect(lastUpdated({ ...base, updatedAt: "2026-11-01T10:00:00.000Z" })).toBe("2026-11-01T10:00:00.000Z");
  });

  it("uses a generic type for unknown categories", () => {
    expect(localBusinessSchema({ ...base, category: "nueva" }, opts)["@type"]).toBe("LocalBusiness");
  });
});

describe("breadcrumbs and faq", () => {
  it("numbers crumbs and keeps the language prefix", () => {
    const ld = breadcrumbSchema([{ name: "Inicio", path: "/" }, { name: "Alojar", path: "/categoria/alojar" }], "https://a", "en");
    expect(ld.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Inicio", item: "https://a/en" },
      { "@type": "ListItem", position: 2, name: "Alojar", item: "https://a/en/categoria/alojar" },
    ]);
  });

  it("returns no FAQPage when there are no questions", () => {
    expect(faqPageSchema([], "es")).toBeNull();
    expect(faqPageSchema([{ question: "¿Q?", answer: "R" }], "es")?.mainEntity).toHaveLength(1);
  });
});

describe("pickNearby", () => {
  const item = (id: string, category: string, avgRating = 0) => ({ _id: id, category, avgRating, ratingCount: 1 });
  it("excludes the current business and prefers other categories", () => {
    const list = [item("self", "hacer"), item("a", "hacer", 5), item("b", "alojar", 3), item("c", "comer", 4), item("d", "alojar", 4)];
    expect(pickNearby(list, { id: "self", category: "hacer" }, 3).map((b) => b._id)).toEqual(["c", "d", "a"]);
  });

  it("respects the maximum", () => {
    const list = Array.from({ length: 10 }, (_, i) => item(`x${i}`, "comer"));
    expect(pickNearby(list, { id: "none", category: "hacer" }, 4)).toHaveLength(4);
  });
});
