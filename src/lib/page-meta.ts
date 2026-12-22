import { useEffect, useSyncExternalStore } from "react";

// Per-page overrides for the document head (title, description, share image, JSON-LD).
// Pages publish them with `usePageMeta`; the single <SeoHead> in the layout reads them,
// so there is exactly one writer of <head> and no effect-order races.
export type PageMeta = {
  title?: string;
  description?: string;
  image?: string;
  type?: "website" | "article" | "business.business";
  modified?: string;
  jsonLd?: Record<string, unknown>[];
};

let current: PageMeta = {};
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function usePageMetaStore(): PageMeta {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
    () => current,
  );
}

// Serialized so callers can pass fresh object literals every render without loops.
export function usePageMeta(meta: PageMeta | null) {
  const key = meta ? JSON.stringify(meta) : "";
  useEffect(() => {
    if (!key) return;
    current = JSON.parse(key) as PageMeta;
    emit();
    return () => {
      current = {};
      emit();
    };
  }, [key]);
}
