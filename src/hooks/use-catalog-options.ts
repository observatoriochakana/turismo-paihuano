import { useEffect } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { FALLBACK_OPTIONS, type CatalogOptions } from "@/convex/lib/options.ts";

const KEY = "catalog-options-v1";

function readSaved(): CatalogOptions | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as CatalogOptions) : null;
  } catch {
    return null;
  }
}

// Admin-managed idiomas and localidades. While loading or offline it uses the
// last copy saved on the device (or the built-in lists).
export function useCatalogOptions(): CatalogOptions {
  const live = useQuery(api.options.list, {});

  useEffect(() => {
    if (!live) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(live));
    } catch {
      // Storage unavailable: the built-in lists are the offline fallback.
    }
  }, [live]);

  return live ?? readSaved() ?? FALLBACK_OPTIONS;
}
