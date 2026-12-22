import { useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useLocalePath } from "@/hooks/use-locale-path.ts";
import { useTerm } from "@/hooks/use-term.ts";
import { ArrowLeft, Lock, SearchX } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty.tsx";
import BusinessCard from "@/components/business-card.tsx";
import PaywallDialog from "@/components/paywall-dialog.tsx";
import { useCatalogOptions } from "@/hooks/use-catalog-options.ts";
import { useCatalogText, useCategory } from "@/hooks/use-catalog.ts";
import { useSelectedLocality } from "@/lib/locality-selection.ts";
import { sortByDistance, useNearMe } from "@/lib/geo.ts";
import { sortByRating } from "@/lib/rating-sort.ts";
import NearMeButton from "@/components/near-me-button.tsx";
import { useCategoryUnlocked } from "@/lib/access.ts";
import PageBreadcrumbs from "@/components/seo/page-breadcrumbs.tsx";
import { useCategorySeo } from "./_hooks/use-category-seo.ts";
import { cn } from "@/lib/utils.ts";
import { useSavedGuide, withFallback } from "@/lib/offline-cache.ts";

type SortOrder = "rating" | "none" | "asc" | "desc";

// Keeps only the options some business actually uses, in their catalog order.
// Selected values stay visible so the visitor can always clear them.
function usedOptions(all: readonly string[], used: Set<string>, selected: string[]) {
  return all.filter((o) => used.has(o) || selected.includes(o));
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full border px-2.5 py-1 text-xs transition-colors cursor-pointer sm:px-3 sm:py-1.5 sm:text-sm",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-card hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}

function CategoryResults({ categoryId }: { categoryId: string }) {
  const category = useCategory(categoryId);
  const saved = useSavedGuide();
  const businesses = withFallback(
    useQuery(api.businesses.listByCategory, { category: categoryId }),
    saved?.filter((b) => b.category === categoryId),
  );
  const [sub, setSub] = useState<string | null>(null);
  const [languages, setLanguages] = useState<string[]>([]);
  const [sort, setSort] = useState<SortOrder>("rating");
  // Shared with the home page and other categories, so it persists while browsing.
  const [locality, setLocality] = useSelectedLocality();
  const { state: nearMe } = useNearMe();
  const origin = nearMe.status === "on" ? nearMe.coords : null;
  const { t } = useTranslation();
  const term = useTerm();
  const { subLabel } = useCatalogText();
  const catalogOptions = useCatalogOptions();

  const results = useMemo(() => {
    if (!businesses) return [];
    const filtered = businesses.filter(
      (b) =>
        (!sub || b.subcategory === sub) &&
        (!locality || b.locality === locality) &&
        languages.every((l) => b.languages.includes(l)),
    );
    // "Cerca de mí" takes priority over the price order while active.
    if (origin) return sortByDistance(filtered, origin);
    const plain = filtered.map((item) => ({ item, km: null }));
    if (sort === "none") return plain;
    // Default: highest rated first (weighted by number of reviews).
    if (sort === "rating") return sortByRating(plain.map((p) => p.item)).map((item) => ({ item, km: null }));
    // Businesses without prices always go last.
    const price = (p: number | null) =>
      p ?? (sort === "asc" ? Infinity : -Infinity);
    return [...plain].sort((a, b) =>
      sort === "asc"
        ? price(a.item.minPrice) - price(b.item.minPrice)
        : price(b.item.minPrice) - price(a.item.minPrice),
    );
  }, [businesses, sub, locality, languages, sort, origin]);

  const options = useMemo(() => {
    const list = businesses ?? [];
    const subs = new Set(list.map((b) => b.subcategory));
    const places = new Set(list.map((b) => b.locality));
    const langs = new Set(list.flatMap((b) => b.languages));
    return {
      subcategories: usedOptions(category?.subcategories ?? [], subs, sub ? [sub] : []),
      localities: usedOptions(catalogOptions.localities, places, locality ? [locality] : []),
      languages: usedOptions(catalogOptions.languages, langs, languages),
    };
  }, [businesses, category, sub, locality, languages, catalogOptions]);

  if (!category) return null;

  const toggleLang = (l: string) =>
    setLanguages((cur) =>
      cur.includes(l) ? cur.filter((x) => x !== l) : [...cur, l],
    );

  return (
    <div className="space-y-6">
      <div className="space-y-3 rounded-2xl border bg-card p-3 sm:space-y-4 sm:p-4">
        <div className="space-y-2">
          <p className="text-sm font-medium">{t("category.subcategory")}</p>
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            <Chip active={sub === null} onClick={() => setSub(null)}>
              {t("common.all")}
            </Chip>
            {options.subcategories.map((s) => (
              <Chip key={s} active={sub === s} onClick={() => setSub(s)}>
                {subLabel(category, s)}
              </Chip>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">{t("category.locality")}</p>
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            <Chip active={locality === null} onClick={() => setLocality(null)}>
              {t("common.all")}
            </Chip>
            {options.localities.map((l) => (
              <Chip
                key={l}
                active={locality === l}
                onClick={() => setLocality(l)}
              >
                {l}
              </Chip>
            ))}
          </div>
        </div>
        {options.languages.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium">{t("category.languages")}</p>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {options.languages.map((l) => (
                <Chip
                  key={l}
                  active={languages.includes(l)}
                  onClick={() => toggleLang(l)}
                >
                  {term(l)}
                </Chip>
              ))}
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium">{t("category.sort")}</p>
          <Select
            value={sort}
            onValueChange={(v) => setSort(v as SortOrder)}
            disabled={!!origin}
          >
            <SelectTrigger className="w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="rating">{t("category.sortRating")}</SelectItem>
              <SelectItem value="none">{t("category.sortNone")}</SelectItem>
              <SelectItem value="asc">{t("category.sortAsc")}</SelectItem>
              <SelectItem value="desc">{t("category.sortDesc")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <NearMeButton />
      </div>

      {businesses === undefined ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[4/5] w-full rounded-2xl" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <Empty className="rounded-2xl border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchX />
            </EmptyMedia>
            <EmptyTitle>{t("category.noResults")}</EmptyTitle>
            <EmptyDescription>
              {locality
                ? t("category.noResultsLocality", { locality })
                : t("category.noResultsHint")}
            </EmptyDescription>
          </EmptyHeader>
          {locality && (
            <EmptyContent>
              <Button size="sm" onClick={() => setLocality(null)}>
                {t("category.allLocalities")}
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {t("category.count", { count: results.length })}
          </p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {results.map(({ item, km }) => (
              <BusinessCard key={item._id} business={item} distanceKm={km} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default function CategoryPage() {
  const { id = "" } = useParams<{ id: string }>();
  const category = useCategory(id);
  const unlocked = useCategoryUnlocked(id);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const { t, i18n } = useTranslation();
  const { categoryLabel, categoryDescription } = useCatalogText();
  const lp = useLocalePath();
  const description = category ? categoryDescription(category) : "";
  // Same subscription as CategoryResults (Convex dedupes it); only while unlocked.
  const listed = useQuery(api.businesses.listByCategory, category && unlocked ? { category: category.slug } : "skip");
  const crumbs = useCategorySeo(
    category ? { slug: category.slug, label: categoryLabel(category), description } : null,
    listed,
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      {crumbs.length > 0 ? (
        <PageBreadcrumbs crumbs={crumbs} />
      ) : (
        <Link
          to={lp("/")}
          className="inline-flex items-center gap-1 pb-4 text-sm text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <ArrowLeft className="size-4" /> {t("common.home")}
        </Link>
      )}
      {!category ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("category.notFound")}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <h1 className="pb-6 font-serif text-3xl font-semibold sm:text-4xl">
            {categoryLabel(category)}
          </h1>
          {description ? (
            <p className="-mt-3 max-w-2xl pb-6 text-muted-foreground">{description}</p>
          ) : (
            i18n.exists(`category.intro.${category.slug}`) && (
              <p className="-mt-3 max-w-2xl pb-6 text-muted-foreground">{t(`category.intro.${category.slug}`)}</p>
            )
          )}
          {unlocked ? (
            <CategoryResults categoryId={category.slug} />
          ) : (
            <Empty className="rounded-2xl border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Lock />
                </EmptyMedia>
                <EmptyTitle>{t("category.locked")}</EmptyTitle>
                <EmptyDescription>
                  {t("category.lockedHint")}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={() => setPaywallOpen(true)}>
                  {t("category.unlock")}
                </Button>
              </EmptyContent>
            </Empty>
          )}
          <PaywallDialog open={paywallOpen} onOpenChange={setPaywallOpen} />
        </>
      )}
    </div>
  );
}
