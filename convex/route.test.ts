import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "./schema.ts";
import { api } from "./_generated/api";
import { modules } from "./test.setup.ts";

async function setup() {
  const t = convexTest(schema, modules);
  const insert = (name: string, hidden = false) =>
    t.run((ctx) =>
      ctx.db.insert("businesses", {
        ownerTokenIdentifier: "admin",
        name,
        subtitle: "",
        photoIds: [],
        description: "",
        languages: [],
        category: "alojar",
        subcategory: "Cabañas",
        products: [],
        summerHours: "",
        winterHours: "",
        whatsapp: "",
        email: "",
        website: "",
        locality: "Pisco Elqui",
        hidden,
      }),
    );
  return { t, insert };
}

const ana = { tokenIdentifier: "issuer|ana" };
const luis = { tokenIdentifier: "issuer|luis" };

describe("route", () => {
  it("requires sign-in or an unlocked email", async () => {
    const { t, insert } = await setup();
    const businessId = await insert("Cabañas Elqui");
    await expect(t.mutation(api.route.toggle, { businessId })).rejects.toThrow();
    expect(await t.query(api.route.list, {})).toBeNull();
    expect(await t.query(api.route.isSaved, { businessId })).toBeNull();
    const stranger = { email: "nadie@gmail.com", deviceId: "d".repeat(64) };
    await expect(t.mutation(api.route.toggle, { businessId, guest: stranger })).rejects.toThrow();
  });

  it("lets a paid subscriber save from an unlocked device without signing in", async () => {
    const { t, insert } = await setup();
    const businessId = await insert("Cabañas Elqui");
    const deviceId = "a".repeat(64);
    await t.run(async (ctx) => {
      const subscriberId = await ctx.db.insert("subscribers", {
        email: "ana@gmail.com",
        paidAt: new Date().toISOString(),
        mpPaymentId: "1",
        amount: 2000,
        deviceCount: 1,
      });
      await ctx.db.insert("subscriberDevices", { subscriberId, deviceId, addedAt: new Date().toISOString() });
    });
    const guest = { email: "Ana@Gmail.com", deviceId };
    await t.mutation(api.route.toggle, { businessId, guest });
    expect(await t.query(api.route.isSaved, { businessId, guest })).toBe(true);
    expect((await t.query(api.route.list, { guest }))?.map((x) => x.name)).toEqual(["Cabañas Elqui"]);
    // Same email from a device it never unlocked is rejected.
    await expect(
      t.mutation(api.route.toggle, { businessId, guest: { email: "ana@gmail.com", deviceId: "b".repeat(64) } }),
    ).rejects.toThrow();
    await t.mutation(api.route.clear, { guest });
    expect(await t.query(api.route.list, { guest })).toEqual([]);
  });

  it("lets a released entrepreneur save with the email alone", async () => {
    const { t, insert } = await setup();
    const businessId = await insert("Cabañas Elqui");
    await t.run((ctx) => ctx.db.insert("entrepreneurEmails", { email: "luis@gmail.com" }));
    const guest = { email: "luis@gmail.com", deviceId: "c".repeat(64) };
    await t.mutation(api.route.toggle, { businessId, guest });
    expect(await t.query(api.route.isSaved, { businessId, guest })).toBe(true);
  });

  it("adds, removes and keeps each user's route private", async () => {
    const { t, insert } = await setup();
    const a = await insert("Cabañas Elqui");
    const b = await insert("Observatorio");
    await t.withIdentity(ana).mutation(api.route.toggle, { businessId: a });
    await t.withIdentity(ana).mutation(api.route.toggle, { businessId: b });
    expect((await t.withIdentity(ana).query(api.route.list, {}))?.map((x) => x.name).sort()).toEqual([
      "Cabañas Elqui",
      "Observatorio",
    ]);
    expect(await t.withIdentity(luis).query(api.route.list, {})).toEqual([]);

    await t.withIdentity(ana).mutation(api.route.toggle, { businessId: a });
    expect(await t.withIdentity(ana).query(api.route.isSaved, { businessId: a })).toBe(false);
    expect(await t.withIdentity(ana).query(api.route.isSaved, { businessId: b })).toBe(true);
  });

  it("clears only the current user's route", async () => {
    const { t, insert } = await setup();
    const a = await insert("Cabañas Elqui");
    await t.withIdentity(ana).mutation(api.route.toggle, { businessId: a });
    await t.withIdentity(luis).mutation(api.route.toggle, { businessId: a });
    await t.withIdentity(ana).mutation(api.route.clear, {});
    expect(await t.withIdentity(ana).query(api.route.list, {})).toEqual([]);
    expect(await t.withIdentity(luis).query(api.route.list, {})).toHaveLength(1);
  });

  it("rejects hidden businesses", async () => {
    const { t, insert } = await setup();
    const hidden = await insert("Oculto", true);
    await expect(t.withIdentity(ana).mutation(api.route.toggle, { businessId: hidden })).rejects.toThrow();
  });
});
