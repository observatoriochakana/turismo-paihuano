import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction, internalMutation, internalQuery, type MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel.d.ts";
import { translateFields } from "./lib/translate.ts";
import { tidyKeywords } from "./lib/seo.ts";

// English/French SEO texts, filled by AI after every Spanish edit. Same revision
// guard as categories and FAQs: a slow job for older text never overwrites newer text.

const CONTEXT =
  "You translate SEO metadata (browser tab title, Google search description, comma-separated keywords) of a tourism guide for Paihuano, Valle de Elqui (Chile). Write natural search phrasing tourists would use in each language. Keep titles concise. Keep the keywords value a comma-separated list.";

export async function queueGlobalTranslation(ctx: MutationCtx, id: Id<"seoSettings">): Promise<void> {
  const row = await ctx.db.get("seoSettings", id);
  if (!row) return;
  const revision = (row.revision ?? 0) + 1;
  await ctx.db.patch("seoSettings", id, { revision, translation: "pending" });
  await ctx.scheduler.runAfter(0, internal.seoTranslations.translateGlobal, { id, revision });
}

export async function queueTitleTranslation(ctx: MutationCtx, id: Id<"seoTitles">): Promise<void> {
  const row = await ctx.db.get("seoTitles", id);
  if (!row) return;
  const revision = row.revision + 1;
  await ctx.db.patch("seoTitles", id, { revision, translation: "pending" });
  await ctx.scheduler.runAfter(0, internal.seoTranslations.translateTitle, { id, revision });
}

export const getGlobal = internalQuery({
  args: { id: v.id("seoSettings") },
  handler: async (ctx, { id }) => {
    const row = await ctx.db.get("seoSettings", id);
    return row
      ? {
          title: row.metaTitleEs,
          description: row.metaDescriptionEs,
          keywords: row.keywordsEs,
          revision: row.revision ?? 0,
        }
      : null;
  },
});

const globalResult = v.union(
  v.object({
    metaTitleEn: v.string(),
    metaTitleFr: v.string(),
    metaDescriptionEn: v.string(),
    metaDescriptionFr: v.string(),
    keywordsEn: v.string(),
    keywordsFr: v.string(),
  }),
  v.null(),
);

export const saveGlobal = internalMutation({
  args: { id: v.id("seoSettings"), revision: v.number(), result: globalResult },
  handler: async (ctx, { id, revision, result }) => {
    const row = await ctx.db.get("seoSettings", id);
    if (!row || (row.revision ?? 0) !== revision) return null;
    await ctx.db.patch("seoSettings", id, result ? { ...result, translation: "done" } : { translation: "failed" });
    return null;
  },
});

export const translateGlobal = internalAction({
  args: { id: v.id("seoSettings"), revision: v.number() },
  handler: async (ctx, { id, revision }): Promise<null> => {
    const row = await ctx.runQuery(internal.seoTranslations.getGlobal, { id });
    if (!row || row.revision !== revision) return null;
    try {
      const { title, description, keywords } = row;
      const r = await translateFields(CONTEXT, ["title", "description", "keywords"], { title, description, keywords });
      const result = {
        metaTitleEn: r.en.title.trim(),
        metaTitleFr: r.fr.title.trim(),
        metaDescriptionEn: r.en.description.trim(),
        metaDescriptionFr: r.fr.description.trim(),
        keywordsEn: tidyKeywords(r.en.keywords),
        keywordsFr: tidyKeywords(r.fr.keywords),
      };
      await ctx.runMutation(internal.seoTranslations.saveGlobal, { id, revision, result });
    } catch (error) {
      console.error("SEO translation failed", error);
      await ctx.runMutation(internal.seoTranslations.saveGlobal, { id, revision, result: null });
    }
    return null;
  },
});

export const getTitle = internalQuery({
  args: { id: v.id("seoTitles") },
  handler: async (ctx, { id }) => {
    const row = await ctx.db.get("seoTitles", id);
    return row ? { title: row.titleEs, revision: row.revision } : null;
  },
});

export const saveTitle = internalMutation({
  args: {
    id: v.id("seoTitles"),
    revision: v.number(),
    result: v.union(v.object({ titleEn: v.string(), titleFr: v.string() }), v.null()),
  },
  handler: async (ctx, { id, revision, result }) => {
    const row = await ctx.db.get("seoTitles", id);
    if (!row || row.revision !== revision) return null;
    await ctx.db.patch("seoTitles", id, result ? { ...result, translation: "done" } : { translation: "failed" });
    return null;
  },
});

export const translateTitle = internalAction({
  args: { id: v.id("seoTitles"), revision: v.number() },
  handler: async (ctx, { id, revision }): Promise<null> => {
    const row = await ctx.runQuery(internal.seoTranslations.getTitle, { id });
    if (!row || row.revision !== revision) return null;
    try {
      const r = await translateFields(CONTEXT, ["title"], { title: row.title });
      await ctx.runMutation(internal.seoTranslations.saveTitle, {
        id,
        revision,
        result: { titleEn: r.en.title.trim(), titleFr: r.fr.title.trim() },
      });
    } catch (error) {
      console.error("SEO title translation failed", error);
      await ctx.runMutation(internal.seoTranslations.saveTitle, { id, revision, result: null });
    }
    return null;
  },
});
