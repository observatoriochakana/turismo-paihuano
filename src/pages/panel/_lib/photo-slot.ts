import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { PHOTO_COUNT } from "@/convex/lib/catalog.ts";

export type PhotoSlot =
  | { kind: "empty" }
  | { kind: "existing"; storageId: Id<"_storage">; url: string }
  | { kind: "new"; file: File; url: string };

export function emptySlots(): PhotoSlot[] {
  return Array.from({ length: PHOTO_COUNT }, () => ({ kind: "empty" }) as const);
}
