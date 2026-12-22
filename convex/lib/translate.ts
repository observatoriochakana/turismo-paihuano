import { ConvexError } from "convex/values";

export type FaqTranslation = {
  questionEn: string;
  answerEn: string;
  questionFr: string;
  answerFr: string;
};

export type FieldTranslations<K extends string> = { en: Record<K, string>; fr: Record<K, string> };

const RULES = `Translate every value of the JSON object you receive from Spanish into English and French.
Keep Markdown formatting, links, numbers, prices and proper names (places, businesses) unchanged. Empty strings stay empty.
Reply only with JSON: {"en": {<same keys>}, "fr": {<same keys>}}`;

function isStringRecord<K extends string>(value: unknown, keys: readonly K[]): value is Record<K, string> {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return keys.every((k) => typeof record[k] === "string");
}

function fail(message: string): never {
  throw new ConvexError({ code: "EXTERNAL_SERVICE_ERROR", message });
}

// Translates a set of Spanish fields in one AI call. Plain fetch to the AI Gateway
// keeps this in the default runtime (no Node SDK needed).
export async function translateFields<K extends string>(
  context: string,
  keys: readonly K[],
  fields: Record<K, string>,
): Promise<FieldTranslations<K>> {
  const apiKey = process.env.HERCULES_API_KEY;
  if (!apiKey) fail("Falta la clave del servicio de IA");

  const response = await fetch("https://ai-gateway.hercules.app/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: "openai/gpt-6-luna",
      reasoning_effort: "none",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: `${context}\n${RULES}` },
        { role: "user", content: JSON.stringify(fields) },
      ],
    }),
  });
  if (!response.ok) fail(`Error de traducción (${response.status})`);
  const data: unknown = await response.json();
  const content =
    typeof data === "object" && data !== null
      ? (data as { choices?: { message?: { content?: unknown } }[] }).choices?.[0]?.message?.content
      : undefined;
  if (typeof content !== "string") fail("Respuesta de traducción vacía");
  const parsed: unknown = JSON.parse(content);
  if (typeof parsed !== "object" || parsed === null) fail("Respuesta de traducción inválida");
  const { en, fr } = parsed as { en?: unknown; fr?: unknown };
  if (!isStringRecord(en, keys) || !isStringRecord(fr, keys)) fail("Respuesta de traducción inválida");
  return { en, fr };
}

const FAQ_CONTEXT = "You translate FAQ entries of a tourism guide for Paihuano, Valle de Elqui (Chile).";

export async function translateFaq(question: string, answer: string): Promise<FaqTranslation> {
  const r = await translateFields(FAQ_CONTEXT, ["question", "answer"], { question, answer });
  return { questionEn: r.en.question, answerEn: r.en.answer, questionFr: r.fr.question, answerFr: r.fr.answer };
}
