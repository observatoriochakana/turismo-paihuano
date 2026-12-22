import { useQuery } from "convex/react";
import { useTranslation } from "react-i18next";
import { CalendarRange, Car, Compass, Droplets } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { useCatalogOptions } from "@/hooks/use-catalog-options.ts";
import { isSupportedLocale } from "@/i18n.ts";
import { usePageMeta } from "@/lib/page-meta.ts";
import { destinationSchema, faqPageSchema } from "@/lib/structured-data.ts";
import QuickFacts, { type QuickFact } from "@/components/seo/quick-facts.tsx";

const PILLARS = ["astro", "wine", "culture", "wellness", "adventure"] as const;

// Direct-answer block on the home page plus the destination and FAQ structured data.
// The FAQs are public and few (admin-managed), so reading them here is cheap.
export default function ValleyGuide() {
  const { t, i18n } = useTranslation();
  const lang = isSupportedLocale(i18n.language) ? i18n.language : "es";
  const faqs = useQuery(api.faqs.list, { locale: lang });
  const { localities } = useCatalogOptions();
  const origin = window.location.origin;

  const faqLd = faqs ? faqPageSchema(faqs, lang) : null;
  usePageMeta({
    jsonLd: [
      destinationSchema({
        origin,
        lang,
        description: t("seo.valleyWhat"),
        localities,
        touristTypes: PILLARS.map((p) => t(`seo.pillar.${p}`)),
      }),
      ...(faqLd ? [faqLd] : []),
    ],
  });

  const facts: QuickFact[] = [
    { key: "what", icon: Compass, label: t("seo.factWhat"), value: t("seo.valleyWhat") },
    { key: "how", icon: Car, label: t("seo.factHow"), value: t("seo.valleyHow") },
    { key: "when", icon: CalendarRange, label: t("seo.factWhen"), value: t("seo.valleyWhen") },
    { key: "tips", icon: Droplets, label: t("seo.factTips"), value: t("seo.valleyTips") },
  ];

  return <QuickFacts title={t("seo.valleyTitle")} facts={facts} />;
}
