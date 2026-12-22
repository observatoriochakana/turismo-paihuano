import { convexTest } from "convex-test";
import { afterEach, describe, expect, it, vi } from "vitest";
import schema from "./schema.ts";
import { api, internal } from "./_generated/api";
import { modules } from "./test.setup.ts";

const adminPassword = "tierra12345";

// Fake AI Gateway: answers "EN:<text>" / "FR:<text>" for every field it receives.
function mockGateway() {
  vi.stubEnv("HERCULES_API_KEY", "test-key");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: { body: string }) => {
      const body = JSON.parse(init.body) as { messages: { content: string }[] };
      const fields = JSON.parse(body.messages[1]!.content) as Record<string, string>;
      const tag = (p: string) =>
        Object.fromEntries(Object.entries(fields).map(([k, val]) => [k, val ? `${p}:${val}` : ""]));
      const content = JSON.stringify({ en: tag("EN"), fr: tag("FR") });
      return new Response(JSON.stringify({ choices: [{ message: { content } }] }));
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("category translations", () => {
  it("translates a new category, its description and a new subcategory", async () => {
    vi.useFakeTimers();
    mockGateway();
    const t = convexTest(schema, modules);
    await t.mutation(api.categories.importDefaults, { adminPassword });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const id = await t.mutation(api.categories.createCategory, { label: "Bienestar", adminPassword });
    await t.mutation(api.categories.setCategoryDescription, { id, description: "Spa y masajes", adminPassword });
    await t.mutation(api.categories.createSubcategory, { categoryId: id, name: "Spa", adminPassword });
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    const c = (await t.query(api.categories.list, {})).find((x) => x.slug === "bienestar")!;
    expect(c).toMatchObject({ labelEn: "EN:Bienestar", labelFr: "FR:Bienestar", descriptionFr: "FR:Spa y masajes" });
    expect(c.subs).toEqual([{ name: "Spa", en: "EN:Spa", fr: "FR:Spa" }]);
  });

  it("re-translates after a rename", async () => {
    vi.useFakeTimers();
    mockGateway();
    const t = convexTest(schema, modules);
    const id = await t.mutation(api.categories.createCategory, { label: "Bienestar", adminPassword });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    await t.mutation(api.categories.renameCategory, { id, label: "Salud", adminPassword });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const c = (await t.query(api.categories.list, {})).find((x) => x.slug === "bienestar")!;
    expect(c.labelEn).toBe("EN:Salud");
  });

  it("backfill only queues rows missing English or French", async () => {
    const t = convexTest(schema, modules);
    await t.run(async (ctx) => {
      const done = await ctx.db.insert("categories", { slug: "a", label: "A", labelEn: "A", labelFr: "A" });
      await ctx.db.insert("categories", { slug: "b", label: "B", labelEn: "B" });
      await ctx.db.insert("subcategories", { categoryId: done, name: "X", nameEn: "X", nameFr: "X" });
      await ctx.db.insert("subcategories", { categoryId: done, name: "Y" });
    });
    const queued = await t.mutation(internal.categoryTranslations.backfill, {});
    expect(queued).toEqual({ categories: 1, subcategories: 1 });
    // Already queued rows are not queued twice.
    expect(await t.mutation(internal.categoryTranslations.backfill, {})).toEqual({ categories: 0, subcategories: 0 });
  });

  it("discards an outdated translation and marks failures", async () => {
    const t = convexTest(schema, modules);
    const id = await t.mutation(api.categories.createCategory, { label: "Uno", adminPassword });
    await t.mutation(api.categories.renameCategory, { id, label: "Dos", adminPassword });
    const stale = { labelEn: "One", labelFr: "Un", descriptionEn: "", descriptionFr: "" };
    await t.mutation(internal.categoryTranslations.saveCategory, { id, revision: 1, result: stale });
    let row = await t.run((ctx) => ctx.db.get("categories", id));
    expect(row?.labelEn).toBeUndefined();
    await t.mutation(internal.categoryTranslations.saveCategory, { id, revision: 2, result: null });
    row = await t.run((ctx) => ctx.db.get("categories", id));
    expect(row?.translation).toBe("failed");
  });
});
