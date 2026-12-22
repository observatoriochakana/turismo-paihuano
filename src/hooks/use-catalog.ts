import { useCallback, useEffect } from "react";
import { useQuery } from "convex/react";
import { useTranslation } from "react-i18next";
import { api } from "@/convex/_generated/api.js";
import { FALLBACK_CATALOG, findCategory, type CatalogCategory } from "@/convex/lib/catalog.ts";
import { useTerm } from "@/hooks/use-term.ts";

const KEY = "catalog-v2";

function readSaved(): CatalogCategory[] | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as CatalogCategory[]) : null;
  } catch {
    return null;
  }
}

// Live categories from "Mi panel". Updates on every admin change. While loading
// or offline it uses the last copy saved on the device (or the built-in list).
export function useCatalog(): CatalogCategory[] {
  const live = useQuery(api.categories.list, {});

  useEffect(() => {
    if (!live) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(live));
    } catch {
      // Storage unavailable: the built-in list is the offline fallback.
    }
  }, [live]);

  return live ?? readSaved() ?? FALLBACK_CATALOG;
}

export function useCategory(slug: string): CatalogCategory | undefined {
  return findCategory(useCatalog(), slug);
}

function pick(lang: string, en: string | undefined, fr: string | undefined) {
  return lang === "en" ? en : lang === "fr" ? fr : undefined;
}

// Category texts in the active language. Uses the AI translation stored in the
// database; while it is missing, the built-in dictionary, then the Spanish text.
// Re-renders on language change, so switching /es, /en, /fr is instant.
export function useCatalogText() {
  const { i18n } = useTranslation();
  const lang = i18n.language;
  const term = useTerm();

  const categoryLabel = useCallback(
    (c: CatalogCategory) => pick(lang, c.labelEn, c.labelFr) || term(c.label),
    [lang, term],
  );
  const categoryDescription = useCallback(
    (c: CatalogCategory) => pick(lang, c.descriptionEn, c.descriptionFr) || c.description || "",
    [lang],
  );
  // `name` is the Spanish subcategory value businesses store.
  const subLabel = useCallback(
    (c: CatalogCategory | undefined, name: string) => {
      const sub = c?.subs?.find((s) => s.name === name);
      return (sub && pick(lang, sub.en, sub.fr)) || term(name);
    },
    [lang, term],
  );
  return { categoryLabel, categoryDescription, subLabel };
}
