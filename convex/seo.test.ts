import { convexTest } from "convex-test";
import { afterEach, describe, expect, it, vi } from "vitest";
import schema from "./schema.ts";
import { api } from "./_generated/api";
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

const spanish = { title: "  Guía   del Elqui ", description: "Descripción", keywords: "pisco, , Elqui ,pisco, estrellas" };

describe("seo", () => {
  it("returns empty texts before anything is saved", async () => {
    const t = convexTest(schema, modules);
    const seo = await t.query(api.seo.get, {});
    expect(seo.title.es).toBe("");
    expect(seo.titles).toEqual([]);
  });

  it("saves normalized Spanish and fills English and French automatically", async () => {
    vi.useFakeTimers();
    mockGateway({
      en: { title: "Elqui Guide", description: "Description", keywords: "pisco, Elqui, Elqui, stars" },
      fr: { title: "Guide de l'Elqui", description: "Description FR", keywords: "pisco, étoiles" },
    });
    const t = convexTest(schema, modules);
    await t.mutation(api.seo.save, { adminPassword, ...spanish });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const seo = await t.query(api.seo.get, {});
    expect(seo.title).toEqual({ es: "Guía del Elqui", en: "Elqui Guide", fr: "Guide de l'Elqui" });
    expect(seo.keywords.es).toBe("pisco, Elqui, estrellas");
    expect(seo.keywords.en).toBe("pisco, Elqui, stars");
    expect(seo.translation).toBe("done");
    const rows = await t.run((ctx) => ctx.db.query("seoSettings").collect());
    expect(rows).toHaveLength(1);
  });

  it("marks the translation failed when the AI call fails", async () => {
    vi.useFakeTimers();
    vi.stubEnv("HERCULES_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("down", { status: 500 })));
    const t = convexTest(schema, modules);
    await t.mutation(api.seo.save, { adminPassword, ...spanish });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect((await t.query(api.seo.get, {})).translation).toBe("failed");
  });

  it("saves, translates and removes a category title", async () => {
    vi.useFakeTimers();
    mockGateway({ en: { title: "Stay in Elqui" }, fr: { title: "Séjourner à Elqui" } });
    const t = convexTest(schema, modules);
    await t.mutation(api.seo.saveTitle, { adminPassword, kind: "category", key: "alojar", title: "Alojamiento en Elqui" });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    let seo = await t.query(api.seo.get, {});
    expect(seo.titles).toEqual([
      { kind: "category", key: "alojar", title: { es: "Alojamiento en Elqui", en: "Stay in Elqui", fr: "Séjourner à Elqui" } },
    ]);
    await t.mutation(api.seo.saveTitle, { adminPassword, kind: "category", key: "alojar", title: " " });
    seo = await t.query(api.seo.get, {});
    expect(seo.titles).toEqual([]);
  });

  it("rejects a wrong admin password", async () => {
    const t = convexTest(schema, modules);
    await expect(t.mutation(api.seo.save, { adminPassword: "nope", ...spanish })).rejects.toThrow(/Contraseña/);
    await expect(
      t.mutation(api.seo.saveTitle, { adminPassword: "nope", kind: "locality", key: "Horcón", title: "x" }),
    ).rejects.toThrow(/Contraseña/);
  });

  it("rejects an overly long title", async () => {
    const t = convexTest(schema, modules);
    await expect(t.mutation(api.seo.save, { adminPassword, ...spanish, title: "x".repeat(121) })).rejects.toThrow(
      /título/,
    );
  });
});
