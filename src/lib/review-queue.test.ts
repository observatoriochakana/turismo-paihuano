import { describe, expect, it } from "vitest";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { upsertPending, type PendingReview } from "./review-queue.ts";

const item = (businessId: string, ownerSub: string, text: string): PendingReview => ({
  businessId: businessId as Id<"businesses">,
  businessName: "Fundo",
  rating: 5,
  text,
  ownerSub,
  queuedAt: "2026-10-29T12:00:00.000Z",
});

describe("upsertPending", () => {
  it("replaces an earlier review by the same author for the same business", () => {
    const list = upsertPending([item("b1", "u1", "old")], item("b1", "u1", "new"));
    expect(list).toHaveLength(1);
    expect(list[0].text).toBe("new");
  });

  it("keeps reviews of other businesses or other authors", () => {
    const list = upsertPending([item("b1", "u1", "a"), item("b2", "u1", "b")], item("b1", "u2", "c"));
    expect(list.map((p) => p.text)).toEqual(["a", "b", "c"]);
  });
});
