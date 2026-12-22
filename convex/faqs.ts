import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import {
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel.d.ts";
import { adminPasswordArg, requireAdmin } from "./lib/admin.ts";
import { translateFaq } from "./lib/translate.ts";

const MAX_FAQS = 200;
const MAX_QUESTION = 300;
const MAX_ANSWER = 5000;

const localeValidator = v.union(v.literal("es"), v.literal("en"), v.literal("fr"));

function bad(message: string, code = "BAD_REQUEST"): never {
  throw new ConvexError({ code, message });
}

function cleanText(value: string, max: number, what: string) {
  const text = value.trim();
  if (!text) bad(`Escribe la ${what}`);
  if (text.length > max) bad(`La ${what} no puede superar ${max} caracteres`);
  return text;
}

function readOrdered(ctx: QueryCtx) {
  return ctx.db.query("faqs").withIndex("by_order").take(MAX_FAQS);
}

async function requireFaq(ctx: MutationCtx, id: Id<"faqs">) {
  const faq = await ctx.db.get("faqs", id);
  if (!faq) bad("La pregunta ya no existe", "NOT_FOUND");
  return faq;
}

// Picks the visitor's language, falling back to Spanish while a translation is missing.
function localize(faq: Doc<"faqs">, locale: "es" | "en" | "fr") {
  const question = locale === "en" ? faq.questionEn : locale === "fr" ? faq.questionFr : undefined;
  const answer = locale === "en" ? faq.answerEn : locale === "fr" ? faq.answerFr : undefined;
  return { _id: faq._id, question: question || faq.questionEs, answer: answer || faq.answerEs };
}

export const list = query({
  args: { locale: localeValidator },
  handler: async (ctx, { locale }) => {
    const faqs = await readOrdered(ctx);
    return faqs.map((faq) => localize(faq, locale));
  },
});

export const listForAdmin = query({
  args: adminPasswordArg,
  handler: async (ctx, { adminPassword }) => {
    requireAdmin(adminPassword);
    const faqs = await readOrdered(ctx);
    return faqs.map((f) => ({
      _id: f._id,
      questionEs: f.questionEs,
      answerEs: f.answerEs,
      order: f.order,
      translation: f.translation,
    }));
  },
});

async function scheduleTranslation(ctx: MutationCtx, id: Id<"faqs">, revision: number) {
  await ctx.scheduler.runAfter(0, internal.faqs.translate, { id, revision });
}

export const create = mutation({
  args: { ...adminPasswordArg, question: v.string(), answer: v.string() },
  handler: async (ctx, { adminPassword, question, answer }) => {
    requireAdmin(adminPassword);
    const existing = await readOrdered(ctx);
    if (existing.length >= MAX_FAQS) bad(`Máximo ${MAX_FAQS} preguntas`);
    const last = existing[existing.length - 1];
    const id = await ctx.db.insert("faqs", {
      questionEs: cleanText(question, MAX_QUESTION, "pregunta"),
      answerEs: cleanText(answer, MAX_ANSWER, "respuesta"),
      order: last ? last.order + 1 : 1,
      revision: 1,
      translation: "pending",
    });
    await scheduleTranslation(ctx, id, 1);
    return id;
  },
});

export const update = mutation({
  args: { ...adminPasswordArg, id: v.id("faqs"), question: v.string(), answer: v.string() },
  handler: async (ctx, { adminPassword, id, question, answer }) => {
    requireAdmin(adminPassword);
    const faq = await requireFaq(ctx, id);
    const questionEs = cleanText(question, MAX_QUESTION, "pregunta");
    const answerEs = cleanText(answer, MAX_ANSWER, "respuesta");
    if (questionEs === faq.questionEs && answerEs === faq.answerEs) return null;
    const revision = faq.revision + 1;
    await ctx.db.patch("faqs", id, { questionEs, answerEs, revision, translation: "pending" });
    await scheduleTranslation(ctx, id, revision);
    return null;
  },
});

export const remove = mutation({
  args: { ...adminPasswordArg, id: v.id("faqs") },
  handler: async (ctx, { adminPassword, id }) => {
    requireAdmin(adminPassword);
    await requireFaq(ctx, id);
    await ctx.db.delete("faqs", id);
    return null;
  },
});

// Moves a question one step up or down by swapping its order with the neighbour.
export const move = mutation({
  args: { ...adminPasswordArg, id: v.id("faqs"), direction: v.union(v.literal("up"), v.literal("down")) },
  handler: async (ctx, { adminPassword, id, direction }) => {
    requireAdmin(adminPassword);
    const faqs = await readOrdered(ctx);
    const index = faqs.findIndex((f) => f._id === id);
    if (index === -1) bad("La pregunta ya no existe", "NOT_FOUND");
    const other = faqs[direction === "up" ? index - 1 : index + 1];
    if (!other) return null;
    // Rewrite positions 1..n so duplicated orders from older data can't block a swap.
    const reordered = [...faqs];
    reordered[index] = other;
    reordered[direction === "up" ? index - 1 : index + 1] = faqs[index];
    await Promise.all(
      reordered.map((f, i) => (f.order === i + 1 ? null : ctx.db.patch("faqs", f._id, { order: i + 1 }))),
    );
    return null;
  },
});

// Re-runs the translation for a question whose last attempt failed.
export const retryTranslation = mutation({
  args: { ...adminPasswordArg, id: v.id("faqs") },
  handler: async (ctx, { adminPassword, id }) => {
    requireAdmin(adminPassword);
    const faq = await requireFaq(ctx, id);
    await ctx.db.patch("faqs", id, { translation: "pending" });
    await scheduleTranslation(ctx, id, faq.revision);
    return null;
  },
});

export const getForTranslation = internalQuery({
  args: { id: v.id("faqs") },
  handler: async (ctx, { id }) => {
    const faq = await ctx.db.get("faqs", id);
    return faq ? { questionEs: faq.questionEs, answerEs: faq.answerEs, revision: faq.revision } : null;
  },
});

export const saveTranslation = internalMutation({
  args: {
    id: v.id("faqs"),
    revision: v.number(),
    result: v.union(
      v.object({
        questionEn: v.string(),
        answerEn: v.string(),
        questionFr: v.string(),
        answerFr: v.string(),
      }),
      v.null(),
    ),
  },
  handler: async (ctx, { id, revision, result }) => {
    const faq = await ctx.db.get("faqs", id);
    // Deleted, or edited again since this job started: a newer job will handle it.
    if (!faq || faq.revision !== revision) return null;
    await ctx.db.patch("faqs", id, result ? { ...result, translation: "done" } : { translation: "failed" });
    return null;
  },
});

export const translate = internalAction({
  args: { id: v.id("faqs"), revision: v.number() },
  handler: async (ctx, { id, revision }): Promise<null> => {
    const faq = await ctx.runQuery(internal.faqs.getForTranslation, { id });
    if (!faq || faq.revision !== revision) return null;
    try {
      const result = await translateFaq(faq.questionEs, faq.answerEs);
      await ctx.runMutation(internal.faqs.saveTranslation, { id, revision, result });
    } catch (error) {
      console.error("FAQ translation failed", error);
      await ctx.runMutation(internal.faqs.saveTranslation, { id, revision, result: null });
    }
    return null;
  },
});
