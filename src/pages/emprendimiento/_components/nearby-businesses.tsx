import { useQuery } from "convex/react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { CategoryIcon } from "@/lib/category-icons.ts";
import { useCatalog, useCatalogText } from "@/hooks/use-catalog.ts";
import { useLocalePath } from "@/hooks/use-locale-path.ts";
import { findCategory } from "@/convex/lib/catalog.ts";
import { pickNearby } from "../_lib/nearby.ts";

const MAX_LINKS = 6;

// Contextual internal links: other categories in the same locality first
// (eg a trek in Alcohuaz -> lodging and food in Alcohuaz), so visitors and crawlers
// move naturally between related places.
export default function NearbyBusinesses({
  businessId,
  category,
  locality,
}: {
  businessId: Id<"businesses">;
  category: string;
  locality: string;
}) {
  const list = useQuery(api.businesses.listByLocality, locality ? { locality } : "skip");
  const catalog = useCatalog();
  const { categoryLabel } = useCatalogText();
  const { t } = useTranslation();
  const lp = useLocalePath();
  if (!list) return null;
  const nearby = pickNearby(list, { id: businessId, category }, MAX_LINKS);
  if (nearby.length === 0) return null;

  return (
    <section aria-labelledby="nearby" className="space-y-3 pt-8">
      <div>
        <h2 id="nearby" className="font-serif text-xl font-semibold">
          {t("seo.nearby", { locality })}
        </h2>
        <p className="text-sm text-muted-foreground">{t("seo.nearbyHint")}</p>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {nearby.map((b) => {
          const cat = findCategory(catalog, b.category);
          return (
            <li key={b._id}>
              <Link
                to={lp(`/emprendimiento/${b._id}`)}
                className="group flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-primary cursor-pointer"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
                  <CategoryIcon slug={b.category} className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{b.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {cat ? categoryLabel(cat) : b.subcategory}
                  </span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          );
        })}
      </ul>
      <Link to={lp("/")} className="inline-block text-sm font-medium text-primary underline-offset-4 hover:underline">
        {t("seo.exploreAll")}
      </Link>
    </section>
  );
}
