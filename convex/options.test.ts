import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "./schema.ts";
import { api } from "./_generated/api";
import { modules } from "./test.setup.ts";

const adminPassword = "tierra12345";

function setup() {
  return convexTest(schema, modules);
}

async function addBusiness(t: ReturnType<typeof setup>, locality: string, languages: string[]) {
  await t.run(async (ctx) => {
    await ctx.db.insert("businesses", {
      ownerTokenIdentifier: "admin",
      name: "Cabañas Elqui",
      subtitle: "",
      photoIds: [],
      description: "",
      languages,
      category: "alojar",
      subcategory: "Cabaña",
      products: [],
      summerHours: "",
      winterHours: "",
      whatsapp: "",
      email: "",
      website: "",
      locality,
    });
  });
}

describe("options", () => {
  it("serves the built-in lists before any admin change", async () => {
    const t = setup();
    const list = await t.query(api.options.list, {});
    expect(list.languages).toContain("Alemán");
    expect(list.localities).toContain("Pisco Elqui");
  });

  it("adds a language and keeps the built-in ones", async () => {
    const t = setup();
    await t.mutation(api.options.add, { kind: "language", name: "Coreano", adminPassword });
    const list = await t.query(api.options.list, {});
    expect(list.languages).toContain("Español");
    expect(list.languages[list.languages.length - 1]).toBe("Coreano");
  });

  it("rejects duplicates ignoring accents and case", async () => {
    const t = setup();
    await expect(t.mutation(api.options.add, { kind: "locality", name: "horcon", adminPassword })).rejects.toThrow(
      /Ya existe/,
    );
  });

  it("rejects a wrong admin password", async () => {
    const t = setup();
    await expect(t.mutation(api.options.add, { kind: "language", name: "X", adminPassword: "no" })).rejects.toThrow();
  });

  it("blocks deleting a language or locality used by a business", async () => {
    const t = setup();
    await addBusiness(t, "Horcón", ["Alemán"]);
    await expect(t.mutation(api.options.remove, { kind: "language", name: "Alemán", adminPassword })).rejects.toThrow(
      /Cámbialos/,
    );
    await expect(t.mutation(api.options.remove, { kind: "locality", name: "Horcón", adminPassword })).rejects.toThrow(
      /Cámbialos/,
    );
  });

  it("deletes an unused option", async () => {
    const t = setup();
    await t.mutation(api.options.remove, { kind: "language", name: "Holandés", adminPassword });
    const list = await t.query(api.options.list, {});
    expect(list.languages).not.toContain("Holandés");
    expect(list.languages).toContain("Español");
  });
});
