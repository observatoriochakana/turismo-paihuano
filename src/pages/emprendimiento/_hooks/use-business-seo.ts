import { useTranslation } from "react-i18next";
import { useCatalogText, useCategory } from "@/hooks/use-catalog.ts";
import { isSupportedLocale } from "@/i18n.ts";
import { usePageMeta } from "@/lib/page-meta.ts";
import {
  breadcrumbSchema,
  lastUpdated,
  localBusinessSchema,
  SITE_NAME,
  type Crumb,
  type SeoBusiness,
} from "@/lib/structured-data.ts";

const MAX_DESCRIPTION = 160;

function clip(text: string) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= MAX_DESCRIPTION ? clean : `${clean.slice(0, MAX_DESCRIPTION - 1).trimEnd()}…`;
}

// Head tags and JSON-LD for one business profile. Called before any early return so
// hook order stays stable; publishes nothing until the business has loaded.
// While locked, contact details are left out of the markup so the paywall still holds.
export function useBusinessSeo(business: SeoBusiness | null | undefined, unlocked: boolean): Crumb[] {
  const { t, i18n } = useTranslation();
  const lang = isSupportedLocale(i18n.language) ? i18n.language : "es";
  const category = useCategory(business?.category ?? "");
  const { categoryLabel, subLabel } = useCatalogText();
  const catLabel = category ? categoryLabel(category) : undefined;

  const crumbs: Crumb[] = business
    ? [
        { name: t("common.home"), path: "/" },
        ...(catLabel ? [{ name: catLabel, path: `/categoria/${business.category}` }] : []),
        { name: business.name, path: `/emprendimiento/${business._id}` },
      ]
    : [];

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const place = [business?.locality, "Valle de Elqui"].filter(Boolean).join(", ");
  const visible: SeoBusiness | null = business
    ? unlocked
      ? business
      : { ...business, phone: "", whatsapp: "", email: "", website: "", instagram: "", facebook: "", tiktok: "", youtube: "" }
    : null;

  usePageMeta(
    business && visible
      ? {
          title: `${business.name} · ${[catLabel, place].filter(Boolean).join(" · ")} | ${SITE_NAME}`,
          description: clip(
            business.description.trim() ||
              business.subtitle.trim() ||
              t("seo.businessFallback", { name: business.name, sub: subLabel(category, business.subcategory), place }),
          ),
          image: business.photoUrls[0],
          type: "business.business",
          modified: lastUpdated(business),
          jsonLd: [
            localBusinessSchema(visible, {
              origin,
              lang,
              categoryLabel: catLabel,
              subLabel: subLabel(category, business.subcategory),
              hoursLabels: { summer: t("business.summer"), winter: t("business.winter") },
            }),
            breadcrumbSchema(crumbs, origin, lang),
          ],
        }
      : null,
  );
  return crumbs;
}
