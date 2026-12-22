// Shared catalog constants used by both backend validation and the frontend UI.
// Categories now live in the database (managed from "Mi panel"); this list only
// seeds an empty database and serves as the offline fallback.
export const DEFAULT_CATEGORIES = [
  {
    id: "alojar",
    label: "Dónde alojar",
    subcategories: ["Hotel", "Hostal", "Cabaña", "Camping", "Glamping"],
  },
  { id: "comer", label: "Dónde comer", subcategories: ["Restaurant", "Fastfood"] },
  { id: "dondebeber", label: "Dónde beber", subcategories: ["Bar", "Pub", "Cafetería", "Viña", "Cervecería"] },
  { id: "beber", label: "Qué beber", subcategories: ["Vino", "Pisco", "Cerveza"] },
  {
    id: "comprar",
    label: "Dónde comprar",
    subcategories: ["Tienda", "Minimarket", "Feria", "Ferretería", "Accesorios automotrices"],
  },
  {
    id: "hacer",
    label: "Qué hacer",
    subcategories: ["Astronomía", "Cabalgata", "Trekking", "Terapia"],
  },
  { id: "visitar", label: "Qué visitar", subcategories: ["Templo", "Museo"] },
  {
    id: "arte",
    label: "Arte(sanía)",
    subcategories: ["Joyas", "Cuero", "Textil", "Madera", "Cerámica", "Vidrio", "Pintura", "Estampado", "Escultura"],
  },
  // Assistance, roadside help and transport for visitors.
  {
    id: "servicios",
    label: "Servicios varios",
    subcategories: ["Vulcanización y Grúa", "Mecánica", "Uber"],
  },
  // Always last in menus and category grids.
  {
    id: "asociacion",
    label: "Asociación",
    subcategories: ["Comercio", "Turismo", "Artesanía", "Cultura", "Terapia", "Música", "General"],
  },
] as const;

// Categories anyone can browse without paying.
export const FREE_CATEGORIES: readonly string[] = ["visitar"];

// Categories whose products carry a duration (tours, rides, therapy sessions),
// across all their subcategories.
export const DURATION_CATEGORIES: readonly string[] = ["hacer", "terapia"];

export function hasDuration(slug: string | undefined): boolean {
  return slug !== undefined && DURATION_CATEGORIES.includes(slug);
}

// Always shown last in menus and category grids.
export const LAST_CATEGORY = "asociacion";

// Built-in languages and localities: seed the admin-managed lists and serve as
// the offline fallback (see convex/lib/options.ts).
export const LANGUAGES = [
  "Español",
  "Inglés",
  "Portugués",
  "Francés",
  "Alemán",
  "Italiano",
  "Chino",
  "Japonés",
  "Holandés",
] as const;

// Sectors of the Paihuano commune used to classify and filter businesses.
export const LOCALITIES = [
  "Pisco Elqui",
  "Horcón",
  "Alcohuaz",
  "Cochiguaz",
  "El Colorado",
  "Monte Grande",
  "Paihuano",
  "Tres Cruces",
  "Chanchoquí",
] as const;

export const MAX_PRODUCTS = 5;
export const PHOTO_COUNT = 3;

// Shape shared by the public category list and the offline fallback.
// `label`, `description` and `subcategories` are the Spanish base (businesses store
// the Spanish subcategory name); the En/Fr values are AI translations, missing
// until the translation job finishes.
export type CatalogSubcategory = { name: string; en?: string; fr?: string };
export type CatalogCategory = {
  slug: string;
  label: string;
  subcategories: string[];
  labelEn?: string;
  labelFr?: string;
  description?: string;
  descriptionEn?: string;
  descriptionFr?: string;
  subs?: CatalogSubcategory[];
};

export const FALLBACK_CATALOG: CatalogCategory[] = DEFAULT_CATEGORIES.map((c) => ({
  slug: c.id,
  label: c.label,
  subcategories: [...c.subcategories],
}));

// Creation order, except LAST_CATEGORY which always goes at the end.
export function sortCatalog<T extends { slug: string }>(list: T[]): T[] {
  return [...list.filter((c) => c.slug !== LAST_CATEGORY), ...list.filter((c) => c.slug === LAST_CATEGORY)];
}

export function findCategory<T extends { slug: string }>(list: T[] | undefined, slug: string): T | undefined {
  return list?.find((c) => c.slug === slug);
}

// Case and accent-insensitive comparison so "Cabaña" and "cabana" count as duplicates.
export function normalizeName(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
}

export function slugify(label: string): string {
  return normalizeName(label).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "categoria";
}
