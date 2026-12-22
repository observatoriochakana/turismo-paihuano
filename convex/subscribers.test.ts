import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "./schema.ts";
import { api } from "./_generated/api";
import { modules } from "./test.setup.ts";

const DEVICES = ["1", "2", "3", "4"].map((d) => d.repeat(64));

async function setup() {
  const t = convexTest(schema, modules);
  await t.run(async (ctx) => {
    await ctx.db.insert("subscribers", {
      email: "ana@gmail.com",
      paidAt: "2026-10-29T12:00:00.000Z",
      mpPaymentId: "1",
      amount: 2000,
      deviceCount: 0,
    });
  });
  return t;
}

describe("claimDevice", () => {
  it("rejects emails that never paid", async () => {
    const t = await setup();
    const res = await t.mutation(api.subscribers.claimDevice, { email: "otro@gmail.com", deviceId: DEVICES[0] });
    expect(res).toEqual({ ok: false, reason: "not_found" });
  });

  it("matches emails case-insensitively", async () => {
    const t = await setup();
    const res = await t.mutation(api.subscribers.claimDevice, { email: " Ana@Gmail.com ", deviceId: DEVICES[0] });
    expect(res).toEqual({ ok: true, email: "ana@gmail.com" });
  });

  it("does not count the same device twice", async () => {
    const t = await setup();
    for (let i = 0; i < 3; i++) {
      await t.mutation(api.subscribers.claimDevice, { email: "ana@gmail.com", deviceId: DEVICES[0] });
    }
    const count = await t.run(async (ctx) => (await ctx.db.query("subscribers").first())?.deviceCount);
    expect(count).toBe(1);
  });

  it("blocks a fourth distinct device but keeps the first three working", async () => {
    const t = await setup();
    for (const id of DEVICES.slice(0, 3)) {
      expect((await t.mutation(api.subscribers.claimDevice, { email: "ana@gmail.com", deviceId: id })).ok).toBe(true);
    }
    expect(await t.mutation(api.subscribers.claimDevice, { email: "ana@gmail.com", deviceId: DEVICES[3] })).toEqual({
      ok: false,
      reason: "limit",
    });
    expect((await t.mutation(api.subscribers.claimDevice, { email: "ana@gmail.com", deviceId: DEVICES[1] })).ok).toBe(true);
  });

  it("rejects malformed device ids", async () => {
    const t = await setup();
    const res = await t.mutation(api.subscribers.claimDevice, { email: "ana@gmail.com", deviceId: "x" });
    expect(res).toEqual({ ok: false, reason: "invalid" });
  });
});

describe("listForAdmin", () => {
  const paginationOpts = { numItems: 10, cursor: null };

  it("refuses a wrong admin password", async () => {
    const t = await setup();
    await expect(
      t.query(api.subscribers.listForAdmin, { paginationOpts, adminPassword: "nope" }),
    ).rejects.toThrow();
  });

  it("lists subscribers for the admin", async () => {
    const t = await setup();
    const res = await t.query(api.subscribers.listForAdmin, { paginationOpts, adminPassword: "tierra12345" });
    expect(res.page.map((s) => s.email)).toEqual(["ana@gmail.com"]);
  });
});

describe("admin add/remove", () => {
  const admin = { adminPassword: "tierra12345" };

  it("adds an email that can unlock and records the payment in Finanzas", async () => {
    const t = await setup();
    await t.mutation(api.subscribers.addForAdmin, { email: " Luis@Gmail.com", amount: 2000, paidOn: "2026-11-01", ...admin });
    expect(await t.mutation(api.subscribers.claimDevice, { email: "luis@gmail.com", deviceId: DEVICES[0] })).toEqual({
      ok: true,
      email: "luis@gmail.com",
    });
    const payments = await t.run((ctx) => ctx.db.query("payments").collect());
    expect(payments).toMatchObject([{ kind: "subscription", amount: 2000, email: "luis@gmail.com" }]);
  });

  it("re-adding an email keeps its device count", async () => {
    const t = await setup();
    await t.mutation(api.subscribers.claimDevice, { email: "ana@gmail.com", deviceId: DEVICES[0] });
    await t.mutation(api.subscribers.addForAdmin, { email: "ana@gmail.com", amount: 0, paidOn: "2026-11-01", ...admin });
    const sub = await t.run(async (ctx) => await ctx.db.query("subscribers").first());
    expect(sub?.deviceCount).toBe(1);
    expect(await t.run((ctx) => ctx.db.query("payments").collect())).toHaveLength(0);
  });

  it("removing an email blocks new unlocks", async () => {
    const t = await setup();
    const sub = await t.run(async (ctx) => await ctx.db.query("subscribers").first());
    await t.mutation(api.subscribers.removeForAdmin, { id: sub!._id, ...admin });
    expect(await t.mutation(api.subscribers.claimDevice, { email: "ana@gmail.com", deviceId: DEVICES[0] })).toEqual({
      ok: false,
      reason: "not_found",
    });
  });

  it("rejects a wrong admin password", async () => {
    const t = await setup();
    await expect(
      t.mutation(api.subscribers.addForAdmin, { email: "x@gmail.com", amount: 0, paidOn: "2026-11-01", adminPassword: "no" }),
    ).rejects.toThrow();
  });

  it("a subscription registered in Finanzas with an email unlocks that email", async () => {
    const t = await setup();
    await t.mutation(api.payments.add, { kind: "subscription", amount: 2000, email: "eva@gmail.com", paidOn: "2026-11-01", ...admin });
    expect((await t.mutation(api.subscribers.claimDevice, { email: "eva@gmail.com", deviceId: DEVICES[0] })).ok).toBe(true);
  });
});
