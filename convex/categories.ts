import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query, type MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel.d.ts";
import { adminPasswordArg, requireAdmin } from "./lib/admin.ts";
import { normalizeName, slugify } from "./lib/catalog.ts";
import { ensureSeeded, groupSubs, loadCatalog, readCategoryRows } from "./lib/categories.ts";
import { queueCategoryTranslation, queueSubcategoryTranslation } from "./categoryTranslations.ts";
import { deleteSeoTitle } from "./lib/seo.ts";

const MAX_NAME = 60;
const MAX_DESCRIPTION = 400;
// Caps for the bounded reads used to count or rename linked businesses.
const BUSINESS_SCAN = 500;

function bad(message: string, code = "BAD_REQUEST"): never {
  throw new ConvexError({ code, message });
}

function cleanName(value: string, what: string) {
  const name = value.trim().replace(/\s+/g, " ");
  if (!name) bad(`Escribe el nombre de la ${what}`);
  if (name.length > MAX_NAME) bad(`El nombre no puede superar ${MAX_NAME} caracteres`);
  return name;
}

async function requireCategory(ctx: MutationCtx, id: Id<"categories">) {
  const category = await ctx.db.get("categories", id);
  if (!category) bad("La categoría ya no existe", "NOT_FOUND");
  return category;
}

async function requireSubcategory(ctx: MutationCtx, id: Id<"subcategories">) {
  const sub = await ctx.db.get("subcategories", id);
  if (!sub) bad("La subcategoría ya no existe", "NOT_FOUND");
  return sub;
}

async function assertUniqueLabel(ctx: MutationCtx, label: string, exceptId?: Id<"categories">) {
  const { categories } = await readCategoryRows(ctx);
  if (categories.some((c) => c._id !== exceptId && normalizeName(c.label) === normalizeName(label)))
    bad("Ya existe una categoría con ese nombre", "CONFLICT");
}

async function assertUniqueSub(ctx: MutationCtx, categoryId: Id<"categories">, name: string, exceptId?: Id<"subcategories">) {
  const siblings = await ctx.db
    .query("subcategories")
    .withIndex("by_categoryId", (q) => q.eq("categoryId", categoryId))
    .take(200);
  if (siblings.some((s) => s._id !== exceptId && normalizeName(s.name) === normalizeName(name)))
    bad("Esa subcategoría ya existe en esta categoría", "CONFLICT");
}

function businessesIn(ctx: MutationCtx, slug: string, sub: string) {
  return ctx.db
    .query("businesses")
    .withIndex("by_category_and_subcategory", (q) => q.eq("category", slug).eq("subcategory", sub))
    .take(BUSINESS_SCAN);
}

// Public: drives the home grid, category pages, filters and the business form.
export const list = query({
  args: {},
  handler: async (ctx) => await loadCatalog(ctx),
});

// Admin tree with how many businesses use each category and subcategory.
export const listForAdmin = query({
  args: adminPasswordArg,
  handler: async (ctx, { adminPassword }) => {
    requireAdmin(adminPassword);
    const { categories, subcategories } = await readCategoryRows(ctx);
    const subs = groupSubs(subcategories);
    return await Promise.all(
      categories.map(async (c) => {
        const businesses = await ctx.db
          .query("businesses")
          .withIndex("by_category", (q) => q.eq("category", c.slug))
          .take(BUSINESS_SCAN);
        const perSub = new Map<string, number>();
        for (const b of businesses) perSub.set(b.subcategory, (perSub.get(b.subcategory) ?? 0) + 1);
        return {
          _id: c._id,
          slug: c.slug,
          label: c.label,
          description: c.description ?? "",
          translation: c.translation ?? null,
          labelEn: c.labelEn,
          labelFr: c.labelFr,
          businessCount: businesses.length,
          subcategories: (subs.get(c._id) ?? []).map((s) => ({
            _id: s._id,
            name: s.name,
            translation: s.translation ?? null,
            nameEn: s.nameEn,
            nameFr: s.nameFr,
            businessCount: perSub.get(s.name) ?? 0,
          })),
        };
      }),
    );
  },
});

export const createCategory = mutation({
  args: { label: v.string(), ...adminPasswordArg },
  handler: async (ctx, { label, adminPassword }) => {
    requireAdmin(adminPassword);
    await ensureSeeded(ctx);
    const clean = cleanName(label, "categoría");
    await assertUniqueLabel(ctx, clean);
    // The slug is permanent (used in links), so make it unique once.
    const base = slugify(clean);
    let slug = base;
    for (let i = 2; await ctx.db.query("categories").withIndex("by_slug", (q) => q.eq("slug", slug)).first(); i++) {
      slug = `${base}-${i}`;
    }
    const id = await ctx.db.insert("categories", { slug, label: clean });
    await queueCategoryTranslation(ctx, id);
    return id;
  },
});

// Only the label changes; the slug (stored on businesses and in links) stays.
export const renameCategory = mutation({
  args: { id: v.id("categories"), label: v.string(), ...adminPasswordArg },
  handler: async (ctx, { id, label, adminPassword }) => {
    requireAdmin(adminPassword);
    const category = await requireCategory(ctx, id);
    const clean = cleanName(label, "categoría");
    if (clean === category.label) return null;
    await assertUniqueLabel(ctx, clean, id);
    await ctx.db.patch("categories", id, { label: clean });
    await queueCategoryTranslation(ctx, id);
    return null;
  },
});

// Short Spanish text shown under the category title; empty removes it.
export const setCategoryDescription = mutation({
  args: { id: v.id("categories"), description: v.string(), ...adminPasswordArg },
  handler: async (ctx, { id, description, adminPassword }) => {
    requireAdmin(adminPassword);
    const category = await requireCategory(ctx, id);
    const clean = description.trim();
    if (clean.length > MAX_DESCRIPTION) bad(`La descripción no puede superar ${MAX_DESCRIPTION} caracteres`);
    if (clean === (category.description ?? "")) return null;
    await ctx.db.patch("categories", id, {
      description: clean || undefined,
      ...(clean ? {} : { descriptionEn: undefined, descriptionFr: undefined }),
    });
    await queueCategoryTranslation(ctx, id);
    return null;
  },
});

// Re-runs the English/French translation (used after a failed attempt).
export const retryCategoryTranslation = mutation({
  args: { id: v.id("categories"), ...adminPasswordArg },
  handler: async (ctx, { id, adminPassword }) => {
    requireAdmin(adminPassword);
    await requireCategory(ctx, id);
    await queueCategoryTranslation(ctx, id);
    return null;
  },
});

export const retrySubcategoryTranslation = mutation({
  args: { id: v.id("subcategories"), ...adminPasswordArg },
  handler: async (ctx, { id, adminPassword }) => {
    requireAdmin(adminPassword);
    await requireSubcategory(ctx, id);
    await queueSubcategoryTranslation(ctx, id);
    return null;
  },
});

// Blocked while any business (published, hidden or draft) still uses it.
export const removeCategory = mutation({
  args: { id: v.id("categories"), ...adminPasswordArg },
  handler: async (ctx, { id, adminPassword }) => {
    requireAdmin(adminPassword);
    const category = await requireCategory(ctx, id);
    const used = await ctx.db
      .query("businesses")
      .withIndex("by_category", (q) => q.eq("category", category.slug))
      .first();
    if (used) bad("Esta categoría tiene emprendimientos asignados. Muévelos a otra categoría antes de eliminarla.", "CONFLICT");
    const subs = await ctx.db
      .query("subcategories")
      .withIndex("by_categoryId", (q) => q.eq("categoryId", id))
      .take(200);
    await Promise.all(subs.map((s) => ctx.db.delete("subcategories", s._id)));
    await deleteSeoTitle(ctx, "category", category.slug);
    await ctx.db.delete("categories", id);
    return null;
  },
});

export const createSubcategory = mutation({
  args: { categoryId: v.id("categories"), name: v.string(), ...adminPasswordArg },
  handler: async (ctx, { categoryId, name, adminPassword }) => {
    requireAdmin(adminPassword);
    await requireCategory(ctx, categoryId);
    const clean = cleanName(name, "subcategoría");
    await assertUniqueSub(ctx, categoryId, clean);
    const id = await ctx.db.insert("subcategories", { categoryId, name: clean });
    await queueSubcategoryTranslation(ctx, id);
    return id;
  },
});

// Businesses store the subcategory name, so they are renamed along with it.
export const renameSubcategory = mutation({
  args: { id: v.id("subcategories"), name: v.string(), ...adminPasswordArg },
  handler: async (ctx, { id, name, adminPassword }) => {
    requireAdmin(adminPassword);
    const sub = await requireSubcategory(ctx, id);
    const category = await requireCategory(ctx, sub.categoryId);
    const clean = cleanName(name, "subcategoría");
    if (clean === sub.name) return null;
    await assertUniqueSub(ctx, sub.categoryId, clean, id);
    const linked = await businessesIn(ctx, category.slug, sub.name);
    await Promise.all(linked.map((b) => ctx.db.patch("businesses", b._id, { subcategory: clean })));
    await ctx.db.patch("subcategories", id, { name: clean });
    await queueSubcategoryTranslation(ctx, id);
    return null;
  },
});

export const removeSubcategory = mutation({
  args: { id: v.id("subcategories"), ...adminPasswordArg },
  handler: async (ctx, { id, adminPassword }) => {
    requireAdmin(adminPassword);
    const sub = await requireSubcategory(ctx, id);
    const category = await requireCategory(ctx, sub.categoryId);
    const used = await ctx.db
      .query("businesses")
      .withIndex("by_category_and_subcategory", (q) => q.eq("category", category.slug).eq("subcategory", sub.name))
      .first();
    if (used) bad("Esta subcategoría tiene emprendimientos asignados. Cámbialos de subcategoría antes de eliminarla.", "CONFLICT");
    await ctx.db.delete("subcategories", id);
    return null;
  },
});

// The admin sends the full list in its new order; it must match the current set
// exactly so a stale screen cannot drop or duplicate rows.
function assertSameSet<T extends string>(current: T[], next: T[]) {
  const unique = new Set(next);
  if (unique.size !== next.length || next.length !== current.length || current.some((id) => !unique.has(id)))
    bad("La lista cambió mientras la ordenabas. Vuelve a intentarlo.", "CONFLICT");
}

export const reorderCategories = mutation({
  args: { ids: v.array(v.id("categories")), ...adminPasswordArg },
  handler: async (ctx, { ids, adminPassword }) => {
    requireAdmin(adminPassword);
    const { categories } = await readCategoryRows(ctx);
    assertSameSet(
      categories.map((c) => c._id),
      ids,
    );
    await Promise.all(ids.map((id, order) => ctx.db.patch("categories", id, { order })));
    return null;
  },
});

export const reorderSubcategories = mutation({
  args: { categoryId: v.id("categories"), ids: v.array(v.id("subcategories")), ...adminPasswordArg },
  handler: async (ctx, { categoryId, ids, adminPassword }) => {
    requireAdmin(adminPassword);
    await requireCategory(ctx, categoryId);
    const subs = await ctx.db
      .query("subcategories")
      .withIndex("by_categoryId", (q) => q.eq("categoryId", categoryId))
      .take(200);
    assertSameSet(
      subs.map((s) => s._id),
      ids,
    );
    await Promise.all(ids.map((id, order) => ctx.db.patch("subcategories", id, { order })));
    return null;
  },
});

// One-time copy of the built-in categories into the database.
export const seedDefaults = internalMutation({
  args: {},
  handler: async (ctx) => {
    await ensureSeeded(ctx);
    return null;
  },
});

// Panel button shown while the table is still empty (eg on a fresh deployment).
export const importDefaults = mutation({
  args: adminPasswordArg,
  handler: async (ctx, { adminPassword }) => {
    requireAdmin(adminPassword);
    await ensureSeeded(ctx);
    return null;
  },
});
