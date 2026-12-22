import { ConvexError, v } from "convex/values";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { adminPasswordArg, requireAdmin } from "./lib/admin";
import { cleanText, tidyKeywords } from "./lib/seo";
import { queueGlobalTranslation, queueTitleTranslation } from "./seoTranslations";

const SEO_KEY = "global";
// Few categories and localities (tens), read whole with a fixed cap.
const MAX_TITLES = 300;

// Google shows ~60 title and ~160 description characters; longer text is still
// valid, so the panel only warns. These hard caps just stop abuse.
export const SEO_LIMITS = { metaTitle: 120, metaDescription: 320, keywords: 500 } as const;

const titleKindValidator = v.union(v.literal("category"), v.literal("locality"));

function bad(message: string): never {
  throw new ConvexError({ code: "BAD_REQUEST", message });
}

function checkLength(value: string, max: number, what: string) {
  if (value.length > max) bad(`${what} supera ${max} caracteres`);
}

async function getRow(ctx: QueryCtx) {
  return await ctx.db
    .query("seoSettings")
    .withIndex("by_key", (q) => q.eq("key", SEO_KEY))
    .unique();
}

type LangText = { es: string; en: string; fr: string };
type SeoTitleEntry = { kind: "category" | "locality"; key: string; title: LangText };

// Public: every visitor's page head reads it. En/Fr may be empty while translating.
export const get = query({
  args: {},
  handler: async (ctx) => {
    const [row, titles] = await Promise.all([getRow(ctx), ctx.db.query("seoTitles").take(MAX_TITLES)]);
    const text = (es = "", en = "", fr = ""): LangText => ({ es, en, fr });
    return {
      title: text(row?.metaTitleEs, row?.metaTitleEn, row?.metaTitleFr),
      description: text(row?.metaDescriptionEs, row?.metaDescriptionEn, row?.metaDescriptionFr),
      keywords: text(row?.keywordsEs, row?.keywordsEn, row?.keywordsFr),
      translation: row?.translation ?? null,
      titles: titles.map(
        (t): SeoTitleEntry => ({ kind: t.kind, key: t.key, title: text(t.titleEs, t.titleEn, t.titleFr) }),
      ),
    };
  },
});

// Admin writes the Spanish texts; English and French are translated automatically.
export const save = mutation({
  args: { ...adminPasswordArg, title: v.string(), description: v.string(), keywords: v.string() },
  handler: async (ctx, args) => {
    requireAdmin(args.adminPassword);
    const title = cleanText(args.title);
    const description = cleanText(args.description);
    const keywords = tidyKeywords(args.keywords);
    checkLength(title, SEO_LIMITS.metaTitle, "El título");
    checkLength(description, SEO_LIMITS.metaDescription, "La descripción");
    checkLength(keywords, SEO_LIMITS.keywords, "Las palabras clave");

    const spanish = { metaTitleEs: title, metaDescriptionEs: description, keywordsEs: keywords };
    const row = await getRow(ctx);
    if (!row) {
      const empty = { metaTitleEn: "", metaTitleFr: "", metaDescriptionEn: "", metaDescriptionFr: "", keywordsEn: "", keywordsFr: "" };
      const id = await ctx.db.insert("seoSettings", { key: SEO_KEY, ...spanish, ...empty });
      await queueGlobalTranslation(ctx, id);
      return null;
    }
    const changed =
      row.metaTitleEs !== title || row.metaDescriptionEs !== description || row.keywordsEs !== keywords;
    if (!changed && row.translation !== "failed") return null;
    await ctx.db.patch("seoSettings", row._id, spanish);
    await queueGlobalTranslation(ctx, row._id);
    return null;
  },
});

// Meta Title for one category (key = slug) or locality (key = name). Empty removes it.
export const saveTitle = mutation({
  args: { ...adminPasswordArg, kind: titleKindValidator, key: v.string(), title: v.string() },
  handler: async (ctx, { adminPassword, kind, key, title }) => {
    requireAdmin(adminPassword);
    const clean = cleanText(title);
    checkLength(clean, SEO_LIMITS.metaTitle, "El título");
    const row = await ctx.db
      .query("seoTitles")
      .withIndex("by_kind_and_key", (q) => q.eq("kind", kind).eq("key", key))
      .unique();
    if (!clean) {
      if (row) await ctx.db.delete("seoTitles", row._id);
      return null;
    }
    if (row) {
      if (row.titleEs === clean && row.translation !== "failed") return null;
      await ctx.db.patch("seoTitles", row._id, { titleEs: clean });
      await queueTitleTranslation(ctx, row._id);
      return null;
    }
    const id = await ctx.db.insert("seoTitles", { kind, key, titleEs: clean, revision: 0, translation: "pending" });
    await queueTitleTranslation(ctx, id);
    return null;
  },
});
