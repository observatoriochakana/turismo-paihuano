import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import {
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type QueryCtx,
} from "./_generated/server";
import { adminPasswordArg, requireAdmin } from "./lib/admin";
import { cleanText } from "./lib/seo";
import { translateFields } from "./lib/translate";

const KEY = "global";
export const HOME_TEXT_LIMITS = { title: 160, subtitle: 600 } as const;

const CONTEXT =
  "You translate the hero headline and subheadline of the home page of a tourism guide for Paihuano, Valle de Elqui (Chile). Keep the warm, inviting tone. Keep place names (Pisco Elqui, Horcón, Montegrande, etc.) untranslated.";

async function getRow(ctx: QueryCtx) {
  return await ctx.db
    .query("homeTexts")
    .withIndex("by_key", (q) => q.eq("key", KEY))
    .unique();
}

// Public: the home page reads it. Empty strings mean "use the default copy".
export const get = query({
  args: {},
  handler: async (ctx) => {
    const row = await getRow(ctx);
    return {
      title: { es: row?.titleEs ?? "", en: row?.titleEn ?? "", fr: row?.titleFr ?? "" },
      subtitle: { es: row?.subtitleEs ?? "", en: row?.subtitleEn ?? "", fr: row?.subtitleFr ?? "" },
      translation: row?.translation ?? null,
    };
  },
});

// Admin writes Spanish; English and French are translated automatically.
export const save = mutation({
  args: { ...adminPasswordArg, title: v.string(), subtitle: v.string() },
  handler: async (ctx, args) => {
    requireAdmin(args.adminPassword);
    const title = cleanText(args.title);
    const subtitle = cleanText(args.subtitle);
    if (title.length > HOME_TEXT_LIMITS.title)
      throw new ConvexError({ code: "BAD_REQUEST", message: `El título supera ${HOME_TEXT_LIMITS.title} caracteres` });
    if (subtitle.length > HOME_TEXT_LIMITS.subtitle)
      throw new ConvexError({ code: "BAD_REQUEST", message: `El texto supera ${HOME_TEXT_LIMITS.subtitle} caracteres` });

    const row = await getRow(ctx);
    if (row && row.titleEs === title && row.subtitleEs === subtitle && row.translation !== "failed") return null;
    const revision = (row?.revision ?? 0) + 1;
    // Clear stale translations so visitors never see an old En/Fr next to new Es.
    const fields = {
      titleEs: title,
      subtitleEs: subtitle,
      titleEn: "",
      titleFr: "",
      subtitleEn: "",
      subtitleFr: "",
      revision,
      translation: "pending" as const,
    };
    const id = row ? row._id : await ctx.db.insert("homeTexts", { key: KEY, ...fields });
    if (row) await ctx.db.patch("homeTexts", id, fields);
    if (!title && !subtitle) {
      await ctx.db.patch("homeTexts", id, { translation: "done" });
      return null;
    }
    await ctx.scheduler.runAfter(0, internal.homeTexts.translate, { revision });
    return null;
  },
});

export const getForTranslation = internalQuery({
  args: {},
  handler: async (ctx) => {
    const row = await getRow(ctx);
    return row ? { title: row.titleEs, subtitle: row.subtitleEs, revision: row.revision } : null;
  },
});

export const saveTranslation = internalMutation({
  args: {
    revision: v.number(),
    result: v.union(
      v.object({ titleEn: v.string(), titleFr: v.string(), subtitleEn: v.string(), subtitleFr: v.string() }),
      v.null(),
    ),
  },
  handler: async (ctx, { revision, result }) => {
    const row = await getRow(ctx);
    // An older job must not overwrite the translation of newer text.
    if (!row || row.revision !== revision) return null;
    await ctx.db.patch("homeTexts", row._id, result ? { ...result, translation: "done" } : { translation: "failed" });
    return null;
  },
});

export const translate = internalAction({
  args: { revision: v.number() },
  handler: async (ctx, { revision }): Promise<null> => {
    const row = await ctx.runQuery(internal.homeTexts.getForTranslation, {});
    if (!row || row.revision !== revision) return null;
    try {
      const r = await translateFields(CONTEXT, ["title", "subtitle"], { title: row.title, subtitle: row.subtitle });
      // Keep a blank field blank so that language falls back to the default copy too.
      const pick = (es: string, value: string) => (es ? value.trim() : "");
      await ctx.runMutation(internal.homeTexts.saveTranslation, {
        revision,
        result: {
          titleEn: pick(row.title, r.en.title),
          titleFr: pick(row.title, r.fr.title),
          subtitleEn: pick(row.subtitle, r.en.subtitle),
          subtitleFr: pick(row.subtitle, r.fr.subtitle),
        },
      });
    } catch (error) {
      console.error("Home text translation failed", error);
      await ctx.runMutation(internal.homeTexts.saveTranslation, { revision, result: null });
    }
    return null;
  },
});
