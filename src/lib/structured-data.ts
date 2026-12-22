// Schema.org (JSON-LD) builders for search engines and AI answer engines.
// Pure functions: every URL is built from the `origin` passed in, so they are testable.
import { facebookLink, formatPrice, instagramLink, tiktokLink, websiteLink, youtubeLink } from "@/lib/contact-links.ts";

export type SeoLang = "es" | "en" | "fr";

export const SITE_NAME = "Ruta Local Paihuano - Valle de Elqui";
const REGION = "Región de Coquimbo";
const COUNTRY = "CL";

// Business category slug -> most specific Schema.org type.
const SCHEMA_TYPES: Record<string, string | string[]> = {
  alojar: "LodgingBusiness",
  comer: "Restaurant",
  dondebeber: "BarOrPub",
  beber: "Winery",
  comprar: "Store",
  hacer: ["LocalBusiness", "TouristAttraction"],
  visitar: "TouristAttraction",
  arte: "Store",
  servicios: "AutoRepair",
  terapia: "HealthAndBeautyBusiness",
  propiedades: "RealEstateAgent",
};

// Languages are stored with their Spanish name; Schema.org prefers BCP 47 codes.
const LANGUAGE_CODES: Record<string, string> = {
  Español: "es",
  Inglés: "en",
  Portugués: "pt",
  Francés: "fr",
  Alemán: "de",
  Italiano: "it",
  Chino: "zh",
  Japonés: "ja",
  Holandés: "nl",
};

export type SeoBusiness = {
  _id: string;
  _creationTime: number;
  updatedAt?: string;
  name: string;
  subtitle: string;
  description: string;
  category: string;
  subcategory: string;
  locality: string;
  photoUrls: string[];
  languages: string[];
  products: { name: string; price?: number }[];
  phone?: string;
  whatsapp: string;
  email: string;
  website: string;
  instagram?: string;
  facebook?: string;
  tiktok?: string;
  youtube?: string;
  location?: { lat: number; lng: number };
  summerHours: string;
  winterHours: string;
  avgRating: number;
  ratingCount: number;
};

type JsonLd = Record<string, unknown>;

export function pageUrl(origin: string, lang: SeoLang, path: string): string {
  return `${origin}/${lang}${path === "/" ? "" : path}`;
}

// Last admin save, or the creation date for records saved before updates were tracked.
export function lastUpdated(business: Pick<SeoBusiness, "updatedAt" | "_creationTime">): string {
  return business.updatedAt ?? new Date(business._creationTime).toISOString();
}

const filled = (value?: string) => (value?.trim() ? value.trim() : undefined);

function priceRange(products: SeoBusiness["products"]): string | undefined {
  const prices = products.map((p) => p.price).filter((p): p is number => p !== undefined);
  if (prices.length === 0) return undefined;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? formatPrice(min) : `${formatPrice(min)} - ${formatPrice(max)}`;
}

// Hierarchy shared by every place so engines link it to the same entities.
const PAIHUANO_PLACE: JsonLd = {
  "@type": "AdministrativeArea",
  name: "Paihuano",
  containedInPlace: {
    "@type": "Place",
    name: "Valle de Elqui",
    containedInPlace: {
      "@type": "AdministrativeArea",
      name: REGION,
      containedInPlace: { "@type": "Country", name: "Chile" },
    },
  },
};

export function localBusinessSchema(
  business: SeoBusiness,
  opts: { origin: string; lang: SeoLang; categoryLabel?: string; subLabel?: string; hoursLabels: { summer: string; winter: string } },
): JsonLd {
  const url = pageUrl(opts.origin, opts.lang, `/emprendimiento/${business._id}`);
  const sameAs = [
    filled(business.website) && websiteLink(business.website.trim()),
    filled(business.instagram) && instagramLink(business.instagram ?? ""),
    filled(business.facebook) && facebookLink(business.facebook ?? ""),
    filled(business.tiktok) && tiktokLink(business.tiktok ?? ""),
    filled(business.youtube) && youtubeLink(business.youtube ?? ""),
  ].filter((v): v is string => typeof v === "string");
  const hours = [
    filled(business.summerHours) && { "@type": "PropertyValue", name: opts.hoursLabels.summer, value: business.summerHours.trim() },
    filled(business.winterHours) && { "@type": "PropertyValue", name: opts.hoursLabels.winter, value: business.winterHours.trim() },
  ].filter((v) => typeof v === "object");
  const range = priceRange(business.products);
  const telephone = filled(business.phone) ?? filled(business.whatsapp);
  const offers = business.products
    .filter((p) => p.name.trim())
    .map((p) => ({
      "@type": "Offer",
      name: p.name,
      ...(p.price !== undefined && { price: p.price, priceCurrency: "CLP" }),
    }));

  return {
    "@context": "https://schema.org",
    "@type": SCHEMA_TYPES[business.category] ?? "LocalBusiness",
    "@id": `${url}#business`,
    name: business.name,
    url,
    description: filled(business.description) ?? filled(business.subtitle),
    ...(filled(business.subtitle) && { slogan: business.subtitle.trim() }),
    ...(opts.categoryLabel && {
      keywords: [opts.categoryLabel, opts.subLabel, business.locality, "Valle de Elqui", "Paihuano"].filter(Boolean).join(", "),
    }),
    ...(business.photoUrls.length > 0 && { image: business.photoUrls }),
    ...(telephone && { telephone }),
    ...(filled(business.email) && { email: business.email.trim() }),
    ...(sameAs.length > 0 && { sameAs }),
    address: {
      "@type": "PostalAddress",
      ...(business.locality && { addressLocality: business.locality }),
      addressRegion: REGION,
      addressCountry: COUNTRY,
    },
    ...(business.location && {
      geo: { "@type": "GeoCoordinates", latitude: business.location.lat, longitude: business.location.lng },
      hasMap: `https://www.google.com/maps/search/?api=1&query=${business.location.lat},${business.location.lng}`,
    }),
    containedInPlace: business.locality ? { "@type": "Place", name: business.locality, containedInPlace: PAIHUANO_PLACE } : PAIHUANO_PLACE,
    ...(business.languages.length > 0 && { knowsLanguage: business.languages.map((l) => LANGUAGE_CODES[l] ?? l) }),
    ...(range && { priceRange: range }),
    ...(offers.length > 0 && { makesOffer: offers }),
    ...(hours.length > 0 && { additionalProperty: hours }),
    ...(business.ratingCount > 0 && {
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: Math.round(business.avgRating * 10) / 10,
        ratingCount: business.ratingCount,
        bestRating: 5,
        worstRating: 1,
      },
    }),
    dateModified: lastUpdated(business),
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: `${opts.origin}/` },
  };
}

export type Crumb = { name: string; path: string };

export function breadcrumbSchema(crumbs: Crumb[], origin: string, lang: SeoLang): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: pageUrl(origin, lang, c.path),
    })),
  };
}

export function faqPageSchema(faqs: { question: string; answer: string }[], lang: SeoLang): JsonLd | null {
  if (faqs.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: lang,
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };
}

// The valley itself as a destination, connecting the key local entities.
export function destinationSchema(opts: {
  origin: string;
  lang: SeoLang;
  description: string;
  localities: string[];
  touristTypes: string[];
}): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "TouristDestination",
    "@id": `${opts.origin}/#destination`,
    name: "Paihuano, Valle de Elqui",
    description: opts.description,
    inLanguage: opts.lang,
    url: pageUrl(opts.origin, opts.lang, "/"),
    touristType: opts.touristTypes,
    containedInPlace: PAIHUANO_PLACE.containedInPlace,
    containsPlace: opts.localities.map((name) => ({ "@type": "Place", name })),
    sameAs: ["https://es.wikipedia.org/wiki/Paihuano", "https://es.wikipedia.org/wiki/Valle_de_Elqui"],
    publisher: { "@id": `${opts.origin}/#organization` },
  };
}
