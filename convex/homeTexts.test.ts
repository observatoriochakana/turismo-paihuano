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

describe("homeTexts", () => {
  it("rejects a wrong admin password", async () => {
    const t = convexTest(schema, modules);
    await expect(t.mutation(api.homeTexts.save, { adminPassword: "nope", title: "Hola", subtitle: "" })).rejects.toThrow();
  });

  it("saves Spanish and fills English and French automatically", async () => {
    vi.useFakeTimers();
    mockGateway({ en: { title: "Discover", subtitle: "Lodging" }, fr: { title: "Découvrez", subtitle: "Hébergement" } });
    const t = convexTest(schema, modules);
    await t.mutation(api.homeTexts.save, { adminPassword, title: "  Descubre   el Elqui ", subtitle: "Alojamiento" });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const texts = await t.query(api.homeTexts.get, {});
    expect(texts.title).toEqual({ es: "Descubre el Elqui", en: "Discover", fr: "Découvrez" });
    expect(texts.subtitle).toEqual({ es: "Alojamiento", en: "Lodging", fr: "Hébergement" });
    expect(texts.translation).toBe("done");
  });

  it("keeps a blank field blank in every language so the default text is used", async () => {
    vi.useFakeTimers();
    mockGateway({ en: { title: "Discover", subtitle: "x" }, fr: { title: "Découvrez", subtitle: "y" } });
    const t = convexTest(schema, modules);
    await t.mutation(api.homeTexts.save, { adminPassword, title: "Descubre", subtitle: "  " });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const texts = await t.query(api.homeTexts.get, {});
    expect(texts.subtitle).toEqual({ es: "", en: "", fr: "" });
  });

  it("rejects text over the limit", async () => {
    const t = convexTest(schema, modules);
    await expect(
      t.mutation(api.homeTexts.save, { adminPassword, title: "a".repeat(161), subtitle: "" }),
    ).rejects.toThrow();
  });
});
