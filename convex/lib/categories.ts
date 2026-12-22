import { internal } from "../_generated/api";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel.d.ts";
import { DEFAULT_CATEGORIES, FALLBACK_CATALOG, sortCatalog, type CatalogCategory } from "./catalog.ts";

// The catalog is small (tens of rows), so it is read whole with fixed caps.
const MAX_CATEGORIES = 100;
const MAX_SUBCATEGORIES = 1000;

// Rows with an explicit `order` come first; the rest keep creation order
// (Array.sort is stable and rows arrive in creation order).
export function sortByOrder<T extends { order?: number }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    if (a.order === b.order) return 0;
    if (a.order === undefined) return 1;
    if (b.order === undefined) return -1;
    return a.order - b.order;
  });
}

export async function readCategoryRows(ctx: QueryCtx) {
  const [categories, subcategories] = await Promise.all([
    ctx.db.query("categories").take(MAX_CATEGORIES),
    ctx.db.query("subcategories").take(MAX_SUBCATEGORIES),
  ]);
  // Until the admin reorders, keep the original rule of Asociación last.
  const reordered = categories.some((c) => c.order !== undefined);
  return { categories: reordered ? sortByOrder(categories) : sortCatalog(categories), subcategories };
}

export function groupSubs(subcategories: Doc<"subcategories">[]) {
  const map = new Map<string, Doc<"subcategories">[]>();
  for (const s of subcategories) {
    const list = map.get(s.categoryId) ?? [];
    list.push(s);
    map.set(s.categoryId, list);
  }
  for (const [key, list] of map) map.set(key, sortByOrder(list));
  return map;
}

// Public catalog. Before the admin's first change the table is empty, so the
// built-in list is returned and the app looks exactly as before.
export async function loadCatalog(ctx: QueryCtx): Promise<CatalogCategory[]> {
  const { categories, subcategories } = await readCategoryRows(ctx);
  if (categories.length === 0) return FALLBACK_CATALOG;
  const subs = groupSubs(subcategories);
  return categories.map((c) => {
    const children = subs.get(c._id) ?? [];
    return {
      slug: c.slug,
      label: c.label,
      labelEn: c.labelEn,
      labelFr: c.labelFr,
      description: c.description,
      descriptionEn: c.descriptionEn,
      descriptionFr: c.descriptionFr,
      subcategories: children.map((s) => s.name),
      subs: children.map((s) => ({ name: s.name, en: s.nameEn, fr: s.nameFr })),
    };
  });
}

export async function isValidSubcategory(ctx: QueryCtx, slug: string, sub: string) {
  const catalog = await loadCatalog(ctx);
  return catalog.some((c) => c.slug === slug && c.subcategories.includes(sub));
}

// Copies the built-in list into the database the first time the admin edits it,
// then queues the English/French translation of every copied row.
export async function ensureSeeded(ctx: MutationCtx) {
  if (await ctx.db.query("categories").first()) return;
  for (const c of DEFAULT_CATEGORIES) {
    const categoryId = await ctx.db.insert("categories", { slug: c.id, label: c.label });
    for (const name of c.subcategories) {
      await ctx.db.insert("subcategories", { categoryId, name });
    }
  }
  await ctx.scheduler.runAfter(0, internal.categoryTranslations.backfill, {});
}
