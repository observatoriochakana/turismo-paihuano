import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "./schema.ts";
import { api } from "./_generated/api";
import { modules } from "./test.setup.ts";

const adminPassword = "tierra12345";

async function addBusiness(t: ReturnType<typeof convexTest>, category: string, subcategory: string) {
  await t.run(async (ctx) => {
    await ctx.db.insert("businesses", {
      ownerTokenIdentifier: "admin",
      name: "Cabañas Elqui",
      subtitle: "",
      photoIds: [],
      description: "",
      languages: [],
      category,
      subcategory,
      products: [],
      summerHours: "",
      winterHours: "",
      whatsapp: "",
      email: "",
      website: "",
      locality: "Pisco Elqui",
    });
  });
}

function setup() {
  return convexTest(schema, modules);
}

describe("categories", () => {
  it("serves the built-in list before any admin change", async () => {
    const t = setup();
    const list = await t.query(api.categories.list, {});
    expect(list.map((c) => c.slug)).toContain("alojar");
    expect(list[list.length - 1]?.slug).toBe("asociacion");
  });

  it("creating the first category keeps the built-in ones and adds the new one before Asociación", async () => {
    const t = setup();
    await t.mutation(api.categories.createCategory, { label: "Bienestar", adminPassword });
    const list = await t.query(api.categories.list, {});
    expect(list.map((c) => c.slug).slice(-2)).toEqual(["bienestar", "asociacion"]);
    expect(list.find((c) => c.slug === "alojar")?.subcategories).toContain("Cabaña");
  });

  it("rejects duplicates ignoring accents and case", async () => {
    const t = setup();
    await expect(t.mutation(api.categories.createCategory, { label: "donde comer", adminPassword })).rejects.toThrow(
      /Ya existe/,
    );
  });

  it("rejects a wrong admin password", async () => {
    const t = setup();
    await expect(t.mutation(api.categories.createCategory, { label: "X", adminPassword: "no" })).rejects.toThrow();
  });

  it("adds a subcategory that businesses can then use", async () => {
    const t = setup();
    const id = await t.mutation(api.categories.createCategory, { label: "Bienestar", adminPassword });
    await t.mutation(api.categories.createSubcategory, { categoryId: id, name: "Spa", adminPassword });
    const list = await t.query(api.categories.list, {});
    expect(list.find((c) => c.slug === "bienestar")?.subcategories).toEqual(["Spa"]);
  });

  it("blocks deleting a category or subcategory with businesses", async () => {
    const t = setup();
    await t.mutation(api.categories.importDefaults, { adminPassword });
    await addBusiness(t, "alojar", "Cabaña");
    const admin = await t.query(api.categories.listForAdmin, { adminPassword });
    const alojar = admin.find((c) => c.slug === "alojar")!;
    const cabana = alojar.subcategories.find((s) => s.name === "Cabaña")!;
    expect(alojar.businessCount).toBe(1);
    expect(cabana.businessCount).toBe(1);
    await expect(t.mutation(api.categories.removeCategory, { id: alojar._id, adminPassword })).rejects.toThrow(
      /emprendimientos asignados/,
    );
    await expect(t.mutation(api.categories.removeSubcategory, { id: cabana._id, adminPassword })).rejects.toThrow(
      /emprendimientos asignados/,
    );
  });

  it("deletes an empty category together with its subcategories", async () => {
    const t = setup();
    await t.mutation(api.categories.importDefaults, { adminPassword });
    const admin = await t.query(api.categories.listForAdmin, { adminPassword });
    const arte = admin.find((c) => c.slug === "arte")!;
    await t.mutation(api.categories.removeCategory, { id: arte._id, adminPassword });
    const list = await t.query(api.categories.list, {});
    expect(list.some((c) => c.slug === "arte")).toBe(false);
    const leftover = await t.run((ctx) =>
      ctx.db
        .query("subcategories")
        .withIndex("by_categoryId", (q) => q.eq("categoryId", arte._id))
        .collect(),
    );
    expect(leftover).toEqual([]);
  });

  it("renaming a subcategory also renames it on its businesses", async () => {
    const t = setup();
    await t.mutation(api.categories.importDefaults, { adminPassword });
    await addBusiness(t, "alojar", "Cabaña");
    const admin = await t.query(api.categories.listForAdmin, { adminPassword });
    const cabana = admin.find((c) => c.slug === "alojar")!.subcategories.find((s) => s.name === "Cabaña")!;
    await t.mutation(api.categories.renameSubcategory, { id: cabana._id, name: "Cabañas", adminPassword });
    const sub = await t.run(async (ctx) => (await ctx.db.query("businesses").first())?.subcategory);
    expect(sub).toBe("Cabañas");
  });

  it("reorders categories and subcategories on the public list", async () => {
    const t = setup();
    await t.mutation(api.categories.importDefaults, { adminPassword });
    const admin = await t.query(api.categories.listForAdmin, { adminPassword });
    const ids = admin.map((c) => c._id).reverse();
    await t.mutation(api.categories.reorderCategories, { ids, adminPassword });
    const alojar = admin.find((c) => c.slug === "alojar")!;
    const subIds = alojar.subcategories.map((s) => s._id).reverse();
    await t.mutation(api.categories.reorderSubcategories, { categoryId: alojar._id, ids: subIds, adminPassword });
    const list = await t.query(api.categories.list, {});
    expect(list.map((c) => c.slug)).toEqual(admin.map((c) => c.slug).reverse());
    expect(list.find((c) => c.slug === "alojar")?.subcategories).toEqual(
      alojar.subcategories.map((s) => s.name).reverse(),
    );
  });

  it("rejects a reorder that drops or repeats a category", async () => {
    const t = setup();
    await t.mutation(api.categories.importDefaults, { adminPassword });
    const ids = (await t.query(api.categories.listForAdmin, { adminPassword })).map((c) => c._id);
    await expect(t.mutation(api.categories.reorderCategories, { ids: ids.slice(1), adminPassword })).rejects.toThrow(
      /La lista cambió/,
    );
    await expect(
      t.mutation(api.categories.reorderCategories, { ids: [ids[0]!, ...ids.slice(0, -1)], adminPassword }),
    ).rejects.toThrow(/La lista cambió/);
    await expect(t.mutation(api.categories.reorderCategories, { ids, adminPassword: "no" })).rejects.toThrow();
  });

  it("renaming a category keeps its link (slug)", async () => {
    const t = setup();
    await t.mutation(api.categories.importDefaults, { adminPassword });
    const admin = await t.query(api.categories.listForAdmin, { adminPassword });
    const comer = admin.find((c) => c.slug === "comer")!;
    await t.mutation(api.categories.renameCategory, { id: comer._id, label: "Gastronomía", adminPassword });
    const list = await t.query(api.categories.list, {});
    expect(list.find((c) => c.slug === "comer")?.label).toBe("Gastronomía");
  });
});
