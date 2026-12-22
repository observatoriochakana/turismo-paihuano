import { convexTest } from "convex-test";
import { afterEach, describe, expect, it, vi } from "vitest";
import schema from "./schema.ts";
import { api, internal } from "./_generated/api";
import { modules } from "./test.setup.ts";

const adminPassword = "tierra12345";

function mockGateway(payload: Record<string, Record<string, string>>) {
  vi.stubEnv("HERCULES_API_KEY", "test-key");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(payload) } }] }))),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("faqs", () => {
  it("fills English and French after saving in Spanish", async () => {
    vi.useFakeTimers();
    mockGateway({ en: { question: "How?", answer: "Like this" }, fr: { question: "Comment ?", answer: "Ainsi" } });
    const t = convexTest(schema, modules);
    await t.mutation(api.faqs.create, { adminPassword, question: "¿Cómo?", answer: "Así" });
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    expect(await t.query(api.faqs.list, { locale: "en" })).toMatchObject([{ question: "How?", answer: "Like this" }]);
    expect(await t.query(api.faqs.list, { locale: "fr" })).toMatchObject([{ question: "Comment ?" }]);
    expect(await t.query(api.faqs.list, { locale: "es" })).toMatchObject([{ question: "¿Cómo?" }]);
  });

  it("shows Spanish and marks failed when translation errors", async () => {
    vi.useFakeTimers();
    vi.stubEnv("HERCULES_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("down", { status: 500 })));
    const t = convexTest(schema, modules);
    await t.mutation(api.faqs.create, { adminPassword, question: "¿Horario?", answer: "9 a 18" });
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    expect(await t.query(api.faqs.list, { locale: "en" })).toMatchObject([{ question: "¿Horario?" }]);
    expect(await t.query(api.faqs.listForAdmin, { adminPassword })).toMatchObject([{ translation: "failed" }]);
  });

  it("discards an outdated translation after a new edit", async () => {
    const t = convexTest(schema, modules);
    const id = await t.mutation(api.faqs.create, { adminPassword, question: "Uno", answer: "A" });
    await t.mutation(api.faqs.update, { adminPassword, id, question: "Dos", answer: "B" });
    const stale = { questionEn: "One", answerEn: "A", questionFr: "Un", answerFr: "A" };
    await t.mutation(internal.faqs.saveTranslation, { id, revision: 1, result: stale });
    expect(await t.query(api.faqs.list, { locale: "en" })).toMatchObject([{ question: "Dos" }]);
  });

  it("reorders questions and rejects a wrong password", async () => {
    const t = convexTest(schema, modules);
    await t.mutation(api.faqs.create, { adminPassword, question: "Primera", answer: "x" });
    const second = await t.mutation(api.faqs.create, { adminPassword, question: "Segunda", answer: "y" });
    await t.mutation(api.faqs.move, { adminPassword, id: second, direction: "up" });
    const list = await t.query(api.faqs.list, { locale: "es" });
    expect(list.map((f) => f.question)).toEqual(["Segunda", "Primera"]);
    await expect(t.mutation(api.faqs.create, { adminPassword: "mal", question: "q", answer: "a" })).rejects.toThrow();
  });
});
