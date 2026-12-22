import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "./schema.ts";
import { internal } from "./_generated/api";
import { modules } from "./test.setup.ts";
import { DAILY_LIMIT } from "./assistant.ts";

const ana = { tokenIdentifier: "issuer|ana" };

describe("assistant usage", () => {
  it("rejects visitors without an account or unlocked email", async () => {
    const t = convexTest(schema, modules);
    await expect(t.mutation(internal.assistant.reserve, {})).rejects.toThrow();
    await expect(
      t.mutation(internal.assistant.reserve, { guest: { email: "nadie@gmail.com", deviceId: "a".repeat(64) } }),
    ).rejects.toThrow();
  });

  it("lets a released entrepreneur chat with the email alone", async () => {
    const t = convexTest(schema, modules);
    await t.run((ctx) => ctx.db.insert("entrepreneurEmails", { email: "luis@gmail.com" }));
    await expect(
      t.mutation(internal.assistant.reserve, { guest: { email: "luis@gmail.com", deviceId: "c".repeat(64) } }),
    ).resolves.toBeDefined();
  });

  it("caps messages per day and refunds failed ones", async () => {
    const t = convexTest(schema, modules).withIdentity(ana);
    let lastId = await t.mutation(internal.assistant.reserve, {});
    for (let i = 1; i < DAILY_LIMIT; i++) lastId = await t.mutation(internal.assistant.reserve, {});
    await expect(t.mutation(internal.assistant.reserve, {})).rejects.toThrow();
    await t.mutation(internal.assistant.refund, { usageId: lastId });
    await expect(t.mutation(internal.assistant.reserve, {})).resolves.toBeDefined();
  });
});
