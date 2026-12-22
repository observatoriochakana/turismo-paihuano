import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useLocalePath } from "@/hooks/use-locale-path.ts";
import { useTerm } from "@/hooks/use-term.ts";

type Props = {
  name: string;
  categoryId: string;
  categoryLabel?: string;
  subcategory: string;
  locality: string;
  languages: string[];
};

// Readable summary built from the listing data, so every profile has real text even without a description.
// `categoryLabel` and `subcategory` arrive already in the visitor's language.
export default function BusinessAbout({ name, categoryId, categoryLabel, subcategory, locality, languages }: Props) {
  const { t, i18n } = useTranslation();
  const term = useTerm();
  const lp = useLocalePath();
  // Spanish writes languages in lowercase mid-sentence; English capitalises them.
  const spoken = languages.map(term).join(", ");
  const place = locality ? t("about.place", { locality }) : t("about.placeNone");
  return (
    <section className="space-y-3 rounded-2xl border bg-muted/40 p-5 text-sm leading-relaxed text-muted-foreground">
      <h2 className="font-serif text-xl font-semibold text-foreground">{t("about.title", { name })}</h2>
      <p>
        {t("about.intro", {
          name,
          sub: subcategory.toLowerCase(),
          category: categoryLabel ? t("about.inCategory", { label: categoryLabel }) : "",
          place,
        })}
        {languages.length > 0
          ? t("about.languages", { languages: i18n.language === "en" ? spoken : spoken.toLowerCase() })
          : ""}
      </p>
      <p>{t("about.network")}</p>
      <p>
        <Link to={lp(`/categoria/${categoryId}`)} className="font-medium text-primary underline-offset-4 hover:underline">
          {t("about.more", { label: categoryLabel ?? t("about.thisCategory") })}
        </Link>
      </p>
    </section>
  );
}
