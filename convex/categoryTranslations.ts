import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction, internalMutation, internalQuery, type MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel.d.ts";
import { translateFields } from "./lib/translate.ts";

// English/French copies of category and subcategory names, filled by AI after every
// Spanish edit. Each row carries a `revision` so a slow job for an older text can
// never overwrite a newer one.

const CONTEXT =
  "You translate category and subcategory names (short menu labels) and descriptions of a tourism guide for Paihuano, Valle de Elqui (Chile). Keep labels short, title-like and natural for tourists.";

// Caps for the one-pass backfill; the catalog is tens of rows.
const BACKFILL_CATEGORIES = 100;
const BACKFILL_SUBCATEGORIES = 1000;
// Spacing between backfill jobs so the AI Gateway is not hit all at once.
const BACKFILL_SPACING_MS = 300;

export async function queueCategoryTranslation(ctx: MutationCtx, id: Id<"categories">, delayMs = 0): Promise<void> {
  const row = await ctx.db.get("categories", id);
  if (!row) return;
  const revision = (row.revision ?? 0) + 1;
  await ctx.db.patch("categories", id, { revision, translation: "pending" });
  await ctx.scheduler.runAfter(delayMs, internal.categoryTranslations.translateCategory, { id, revision });
}

export async function queueSubcategoryTranslation(
  ctx: MutationCtx,
  id: Id<"subcategories">,
  delayMs = 0,
): Promise<void> {
  const row = await ctx.db.get("subcategories", id);
  if (!row) return;
  const revision = (row.revision ?? 0) + 1;
  await ctx.db.patch("subcategories", id, { revision, translation: "pending" });
  await ctx.scheduler.runAfter(delayMs, internal.categoryTranslations.translateSubcategory, { id, revision });
}

function categoryNeedsTranslation(c: Doc<"categories">) {
  if (c.translation === "pending") return false;
  const missingDescription = !!c.description && (!c.descriptionEn || !c.descriptionFr);
  return !c.labelEn || !c.labelFr || missingDescription;
}

function subcategoryNeedsTranslation(s: Doc<"subcategories">) {
  return s.translation !== "pending" && (!s.nameEn || !s.nameFr);
}

// One-time pass over existing rows: queues a translation for every row whose
// English or French text is missing. Rows already translated are skipped, so
// running it again only fills the gaps.
export const backfill = internalMutation({
  args: {},
  handler: async (ctx): Promise<{ categories: number; subcategories: number }> => {
    const [categories, subcategories] = await Promise.all([
      ctx.db.query("categories").take(BACKFILL_CATEGORIES),
      ctx.db.query("subcategories").take(BACKFILL_SUBCATEGORIES),
    ]);
    const cats = categories.filter(categoryNeedsTranslation);
    const subs = subcategories.filter(subcategoryNeedsTranslation);
    let slot = 0;
    for (const c of cats) await queueCategoryTranslation(ctx, c._id, slot++ * BACKFILL_SPACING_MS);
    for (const s of subs) await queueSubcategoryTranslation(ctx, s._id, slot++ * BACKFILL_SPACING_MS);
    return { categories: cats.length, subcategories: subs.length };
  },
});

export const getCategory = internalQuery({
  args: { id: v.id("categories") },
  handler: async (ctx, { id }) => {
    const c = await ctx.db.get("categories", id);
    return c ? { label: c.label, description: c.description ?? "", revision: c.revision ?? 0 } : null;
  },
});

export const getSubcategory = internalQuery({
  args: { id: v.id("subcategories") },
  handler: async (ctx, { id }) => {
    const s = await ctx.db.get("subcategories", id);
    return s ? { name: s.name, revision: s.revision ?? 0 } : null;
  },
});

const categoryResult = v.union(
  v.object({ labelEn: v.string(), labelFr: v.string(), descriptionEn: v.string(), descriptionFr: v.string() }),
  v.null(),
);

export const saveCategory = internalMutation({
  args: { id: v.id("categories"), revision: v.number(), result: categoryResult },
  handler: async (ctx, { id, revision, result }) => {
    const c = await ctx.db.get("categories", id);
    // Deleted, or edited again since this job started: the newer job handles it.
    if (!c || (c.revision ?? 0) !== revision) return null;
    if (!result) {
      await ctx.db.patch("categories", id, { translation: "failed" });
      return null;
    }
    // An empty description clears its translations too.
    const description = c.description ? result : { descriptionEn: undefined, descriptionFr: undefined };
    await ctx.db.patch("categories", id, {
      labelEn: result.labelEn,
      labelFr: result.labelFr,
      descriptionEn: description.descriptionEn || undefined,
      descriptionFr: description.descriptionFr || undefined,
      translation: "done",
    });
    return null;
  },
});

export const saveSubcategory = internalMutation({
  args: {
    id: v.id("subcategories"),
    revision: v.number(),
    result: v.union(v.object({ nameEn: v.string(), nameFr: v.string() }), v.null()),
  },
  handler: async (ctx, { id, revision, result }) => {
    const s = await ctx.db.get("subcategories", id);
    if (!s || (s.revision ?? 0) !== revision) return null;
    await ctx.db.patch("subcategories", id, result ? { ...result, translation: "done" } : { translation: "failed" });
    return null;
  },
});

export const translateCategory = internalAction({
  args: { id: v.id("categories"), revision: v.number() },
  handler: async (ctx, { id, revision }): Promise<null> => {
    const c = await ctx.runQuery(internal.categoryTranslations.getCategory, { id });
    if (!c || c.revision !== revision) return null;
    try {
      const r = await translateFields(CONTEXT, ["label", "description"], {
        label: c.label,
        description: c.description,
      });
      const result = {
        labelEn: r.en.label,
        labelFr: r.fr.label,
        descriptionEn: r.en.description,
        descriptionFr: r.fr.description,
      };
      await ctx.runMutation(internal.categoryTranslations.saveCategory, { id, revision, result });
    } catch (error) {
      console.error("Category translation failed", error);
      await ctx.runMutation(internal.categoryTranslations.saveCategory, { id, revision, result: null });
    }
    return null;
  },
});

export const translateSubcategory = internalAction({
  args: { id: v.id("subcategories"), revision: v.number() },
  handler: async (ctx, { id, revision }): Promise<null> => {
    const s = await ctx.runQuery(internal.categoryTranslations.getSubcategory, { id });
    if (!s || s.revision !== revision) return null;
    try {
      const r = await translateFields(CONTEXT, ["name"], { name: s.name });
      await ctx.runMutation(internal.categoryTranslations.saveSubcategory, {
        id,
        revision,
        result: { nameEn: r.en.name, nameFr: r.fr.name },
      });
    } catch (error) {
      console.error("Subcategory translation failed", error);
      await ctx.runMutation(internal.categoryTranslations.saveSubcategory, { id, revision, result: null });
    }
    return null;
  },
});
