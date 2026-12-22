import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "./schema.ts";
import { api } from "./_generated/api";
import { modules } from "./test.setup.ts";

async function setup() {
  const t = convexTest(schema, modules);
  const { businessId, photoId } = await t.run(async (ctx) => {
    const photoId = await ctx.storage.store(new Blob(["x"]));
    const businessId = await ctx.db.insert("businesses", {
      ownerTokenIdentifier: "admin",
      name: "Cabañas Elqui",
      subtitle: "",
      photoIds: [photoId],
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
    });
    return { businessId, photoId };
  });
  return { t, businessId, photoId };
}

const ana = { tokenIdentifier: "issuer|ana" };
const luis = { tokenIdentifier: "issuer|luis" };

describe("likes", () => {
  it("requires sign-in", async () => {
    const { t, businessId } = await setup();
    await expect(t.mutation(api.likes.toggle, { businessId, target: "business" })).rejects.toThrow();
  });

  it("counts one like per user and toggles off", async () => {
    const { t, businessId } = await setup();
    await t.withIdentity(ana).mutation(api.likes.toggle, { businessId, target: "business" });
    await t.withIdentity(luis).mutation(api.likes.toggle, { businessId, target: "business" });
    expect((await t.withIdentity(ana).query(api.likes.summary, { businessId })).business).toEqual({ count: 2, liked: true });
    expect((await t.query(api.likes.summary, { businessId })).business).toEqual({ count: 2, liked: false });

    await t.withIdentity(ana).mutation(api.likes.toggle, { businessId, target: "business" });
    expect((await t.withIdentity(ana).query(api.likes.summary, { businessId })).business).toEqual({ count: 1, liked: false });
  });

  it("keeps photo likes separate and rejects unknown photos", async () => {
    const { t, businessId, photoId } = await setup();
    await t.withIdentity(ana).mutation(api.likes.toggle, { businessId, target: photoId });
    const summary = await t.withIdentity(ana).query(api.likes.summary, { businessId });
    expect(summary[photoId]).toEqual({ count: 1, liked: true });
    expect(summary.business).toBeUndefined();
    await expect(
      t.withIdentity(ana).mutation(api.likes.toggle, { businessId, target: "otra-foto" }),
    ).rejects.toThrow();
  });

  it("lets a paid subscriber like from an unlocked device without signing in", async () => {
    const { t, businessId } = await setup();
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
    const guest = { email: " Ana@Gmail.com ", deviceId };
    await t.mutation(api.likes.toggle, { businessId, target: "business", guest });
    expect((await t.query(api.likes.summary, { businessId, guest })).business).toEqual({ count: 1, liked: true });
    // Same email on a device it never unlocked is not accepted.
    await expect(
      t.mutation(api.likes.toggle, { businessId, target: "business", guest: { email: "ana@gmail.com", deviceId: "b".repeat(64) } }),
    ).rejects.toThrow();
    // Unknown emails are rejected too.
    await expect(
      t.mutation(api.likes.toggle, { businessId, target: "business", guest: { email: "otro@gmail.com", deviceId } }),
    ).rejects.toThrow();
  });

  it("lets a released entrepreneur email like", async () => {
    const { t, businessId } = await setup();
    await t.run((ctx) => ctx.db.insert("entrepreneurEmails", { email: "luis@gmail.com" }));
    const guest = { email: "luis@gmail.com", deviceId: "c".repeat(64) };
    await t.mutation(api.likes.toggle, { businessId, target: "business", guest });
    expect((await t.query(api.likes.summary, { businessId })).business).toEqual({ count: 1, liked: false });
  });

  it("removes likes when the business is deleted", async () => {
    const { t, businessId } = await setup();
    await t.withIdentity(ana).mutation(api.likes.toggle, { businessId, target: "business" });
    await t.mutation(api.businesses.remove, { id: businessId, adminPassword: "tierra12345" });
    await t.finishAllScheduledFunctions(() => {});
    const left = await t.run(async (ctx) => ({
      likes: await ctx.db.query("likes").collect(),
      counts: await ctx.db.query("likeCounts").collect(),
    }));
    expect(left).toEqual({ likes: [], counts: [] });
  });
});
