import { ConvexError, v } from "convex/values";
import { action, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import { guestValidator, resolveLiker } from "./lib/likers.ts";
import { loadCatalog } from "./lib/categories.ts";
import { isVisible } from "./businesses.ts";
import { buildSystemPrompt, type AssistantLanguage } from "./lib/assistantPrompt.ts";

export const DAILY_LIMIT = 30;
const MAX_HISTORY = 12;
const MAX_MESSAGE_LENGTH = 1000;
const MAX_DIRECTORY = 300;

const messageValidator = v.object({
  role: v.union(v.literal("user"), v.literal("assistant")),
  content: v.string(),
});

const languageValidator = v.union(v.literal("es"), v.literal("en"), v.literal("fr"));

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

// Checks access (account or verified unlock email) and counts one message against
// the visitor's daily cap. Returns the usage row so a failed AI call can be refunded.
export const reserve = internalMutation({
  args: { guest: guestValidator },
  handler: async (ctx, { guest }) => {
    const owner = await resolveLiker(ctx, guest);
    if (!owner)
      throw new ConvexError({
        code: "UNAUTHENTICATED",
        message: "Desbloquea la guía con tu correo o inicia sesión para usar el asistente",
      });
    const day = today();
    const row = await ctx.db
      .query("assistantUsage")
      .withIndex("by_owner_and_day", (q) => q.eq("owner", owner).eq("day", day))
      .unique();
    if (row && row.count >= DAILY_LIMIT)
      throw new ConvexError({
        code: "BAD_REQUEST",
        message: `Alcanzaste el límite de ${DAILY_LIMIT} mensajes por hoy. Vuelve mañana.`,
      });
    if (row) {
      await ctx.db.patch("assistantUsage", row._id, { count: row.count + 1 });
      return row._id;
    }
    return await ctx.db.insert("assistantUsage", { owner, day, count: 1 });
  },
});

export const refund = internalMutation({
  args: { usageId: v.id("assistantUsage") },
  handler: async (ctx, { usageId }) => {
    const row = await ctx.db.get("assistantUsage", usageId);
    if (row && row.count > 0) await ctx.db.patch("assistantUsage", usageId, { count: row.count - 1 });
    return null;
  },
});

// Compact one-line-per-business directory the AI recommends from.
export const directory = internalQuery({
  args: {},
  handler: async (ctx): Promise<string> => {
    const [catalog, businesses] = await Promise.all([loadCatalog(ctx), ctx.db.query("businesses").take(MAX_DIRECTORY)]);
    const labels = new Map(catalog.map((c) => [c.slug, c.label]));
    return businesses
      .filter(isVisible)
      .map((b) => {
        const products = b.products
          .map((p) => [p.name, p.duration, p.price !== undefined ? `$${p.price}` : ""].filter(Boolean).join(" "))
          .join("; ");
        const details = [
          b.subtitle,
          b.description.replace(/\s+/g, " ").slice(0, 220),
          products && `Ofrece: ${products}`,
          b.languages.length ? `Idiomas: ${b.languages.join(", ")}` : "",
          b.summerHours && `Horario verano: ${b.summerHours}`,
          b.winterHours && `Horario invierno: ${b.winterHours}`,
        ]
          .filter(Boolean)
          .join(" · ");
        return `${b._id} | ${b.name} | ${labels.get(b.category) ?? b.category} / ${b.subcategory} | ${b.locality} | ${details}`;
      })
      .join("\n");
  },
});

async function callAi(system: string, messages: { role: "user" | "assistant"; content: string }[]): Promise<string> {
  const apiKey = process.env.HERCULES_API_KEY;
  if (!apiKey) throw new ConvexError({ code: "EXTERNAL_SERVICE_ERROR", message: "Falta la clave del servicio de IA" });
  const response = await fetch("https://ai-gateway.hercules.app/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: "openai/gpt-6-luna",
      reasoning_effort: "none",
      messages: [{ role: "system", content: system }, ...messages],
    }),
  });
  if (!response.ok)
    throw new ConvexError({ code: "EXTERNAL_SERVICE_ERROR", message: `El asistente no está disponible (${response.status})` });
  const data: unknown = await response.json();
  const content =
    typeof data === "object" && data !== null
      ? (data as { choices?: { message?: { content?: unknown } }[] }).choices?.[0]?.message?.content
      : undefined;
  if (typeof content !== "string" || !content.trim())
    throw new ConvexError({ code: "EXTERNAL_SERVICE_ERROR", message: "El asistente no respondió" });
  return content.trim();
}

// One chat turn. The conversation lives in the browser; only the recent history is sent.
export const ask = action({
  args: { messages: v.array(messageValidator), language: languageValidator, guest: guestValidator },
  handler: async (ctx, { messages, language, guest }): Promise<string> => {
    const history = messages
      .slice(-MAX_HISTORY)
      .map((m) => ({ role: m.role, content: m.content.trim().slice(0, MAX_MESSAGE_LENGTH) }))
      .filter((m) => m.content);
    const last = history[history.length - 1];
    if (!last || last.role !== "user")
      throw new ConvexError({ code: "BAD_REQUEST", message: "Escribe una pregunta" });

    const usageId = await ctx.runMutation(internal.assistant.reserve, { guest });
    try {
      const directoryText: string = await ctx.runQuery(internal.assistant.directory, {});
      const system = buildSystemPrompt(language satisfies AssistantLanguage, directoryText, today());
      return await callAi(system, history);
    } catch (error) {
      await ctx.runMutation(internal.assistant.refund, { usageId });
      throw error;
    }
  },
});
