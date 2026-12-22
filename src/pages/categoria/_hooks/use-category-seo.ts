import { useTranslation } from "react-i18next";
import { isSupportedLocale } from "@/i18n.ts";
import { usePageMeta } from "@/lib/page-meta.ts";
import { breadcrumbSchema, pageUrl, SITE_NAME, type Crumb } from "@/lib/structured-data.ts";

type ListedBusiness = { _id: string; name: string };

// Breadcrumbs plus an ItemList of the category's businesses, so engines see the
// hierarchy Inicio > Categoría > Emprendimiento.
export function useCategorySeo(
  category: { slug: string; label: string; description: string } | null,
  businesses: ListedBusiness[] | undefined,
): Crumb[] {
  const { t, i18n } = useTranslation();
  const lang = isSupportedLocale(i18n.language) ? i18n.language : "es";
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const crumbs: Crumb[] = category
    ? [
        { name: t("common.home"), path: "/" },
        { name: category.label, path: `/categoria/${category.slug}` },
      ]
    : [];

  usePageMeta(
    category
      ? {
          description: category.description || undefined,
          jsonLd: [
            breadcrumbSchema(crumbs, origin, lang),
            {
              "@context": "https://schema.org",
              "@type": "CollectionPage",
              name: `${category.label} · Paihuano, Valle de Elqui`,
              url: pageUrl(origin, lang, `/categoria/${category.slug}`),
              inLanguage: lang,
              isPartOf: { "@type": "WebSite", name: SITE_NAME, url: `${origin}/` },
              about: { "@type": "Place", name: "Paihuano, Valle de Elqui, Región de Coquimbo, Chile" },
              ...(businesses &&
                businesses.length > 0 && {
                  mainEntity: {
                    "@type": "ItemList",
                    numberOfItems: businesses.length,
                    itemListElement: businesses.slice(0, 50).map((b, i) => ({
                      "@type": "ListItem",
                      position: i + 1,
                      name: b.name,
                      url: pageUrl(origin, lang, `/emprendimiento/${b._id}`),
                    })),
                  },
                }),
            },
          ],
        }
      : null,
  );
  return crumbs;
}
