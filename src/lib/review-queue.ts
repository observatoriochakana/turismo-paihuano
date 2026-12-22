import { useEffect, useSyncExternalStore } from "react";
import { useConvexAuth, useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { useAuth } from "@/hooks/use-auth.ts";
import { useOnline } from "./offline-cache.ts";

// Reviews written without signal are kept on the device and published on reconnect.
export type PendingReview = {
  businessId: Id<"businesses">;
  businessName: string;
  rating: number;
  text: string;
  // Hercules user id of the author, so another account never publishes it.
  ownerSub: string;
  queuedAt: string;
};

const KEY = "pending-reviews-v1";
const listeners = new Set<() => void>();
let snapshot: { raw: string | null; data: PendingReview[] } = { raw: null, data: [] };

function read(): PendingReview[] {
  let raw: string | null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return snapshot.data;
  }
  if (raw !== snapshot.raw) {
    try {
      snapshot = { raw, data: raw ? (JSON.parse(raw) as PendingReview[]) : [] };
    } catch {
      snapshot = { raw, data: [] };
    }
  }
  return snapshot.data;
}

function write(list: PendingReview[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Storage blocked: nothing else we can do on the device.
  }
  listeners.forEach((l) => l());
}

// Only one review per business and author is allowed, so a newer one replaces the old.
export function upsertPending(list: PendingReview[], item: PendingReview): PendingReview[] {
  return [...list.filter((p) => !sameKey(p, item)), item];
}

export function sameKey(a: Pick<PendingReview, "businessId" | "ownerSub">, b: Pick<PendingReview, "businessId" | "ownerSub">) {
  return a.businessId === b.businessId && a.ownerSub === b.ownerSub;
}

export function queueReview(item: PendingReview) {
  write(upsertPending(read(), item));
}

function removePending(item: PendingReview) {
  write(read().filter((p) => !sameKey(p, item)));
}

export function usePendingReviews() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      window.addEventListener("storage", cb);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", cb);
      };
    },
    read,
    () => [],
  );
}

// Errors the server will always repeat: retrying would never succeed.
const FINAL_CODES = new Set(["BAD_REQUEST", "CONFLICT", "NOT_FOUND"]);

let flushing = false;

// Publishes saved reviews once there is signal and the author is signed in.
export function useReviewQueueSync() {
  const online = useOnline();
  const { isAuthenticated } = useConvexAuth();
  const sub = useAuth().user?.profile.sub;
  const create = useMutation(api.reviews.create);
  const pending = usePendingReviews();
  const hasMine = pending.some((p) => p.ownerSub === sub);

  useEffect(() => {
    if (!online || !isAuthenticated || !sub || !hasMine || flushing) return;
    flushing = true;
    const flush = async () => {
      for (const item of read().filter((p) => p.ownerSub === sub)) {
        try {
          await create({ businessId: item.businessId, rating: item.rating, text: item.text });
          removePending(item);
          toast.success(`Tu opinión sobre ${item.businessName} ya fue publicada`);
        } catch (error) {
          const data = error instanceof ConvexError ? (error.data as { code?: string; message?: string }) : null;
          if (data?.code && FINAL_CODES.has(data.code)) {
            removePending(item);
            toast.error(`No se pudo publicar tu opinión sobre ${item.businessName}: ${data.message ?? "error"}`);
          } else {
            // Likely the signal dropped again; keep it for the next reconnect.
            break;
          }
        }
      }
    };
    void flush().finally(() => {
      flushing = false;
    });
  }, [online, isAuthenticated, sub, hasMine, create]);
}
