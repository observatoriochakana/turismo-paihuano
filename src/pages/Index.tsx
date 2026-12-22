import { useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { motion } from "motion/react";
import { Link, useNavigate } from "react-router-dom";
import { Trans, useTranslation } from "react-i18next";
import { useLocalePath } from "@/hooks/use-locale-path.ts";
import { Heart, Lock, MapPinned, Store, Unlock } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle } from
"@/components/ui/empty.tsx";
import BusinessCard, { type BusinessCardData } from "@/components/business-card.tsx";
import PaywallDialog from "@/components/paywall-dialog.tsx";
import { FREE_CATEGORIES } from "@/convex/lib/catalog.ts";
import { CategoryIcon } from "@/lib/category-icons.ts";
import { useCatalog, useCatalogText } from "@/hooks/use-catalog.ts";
import { useUnlocked } from "@/lib/access.ts";
import DonationDialog from "@/components/donation-dialog.tsx";
import { cn } from "@/lib/utils.ts";
import { useSavedGuide } from "@/lib/offline-cache.ts";
import { HERO_IMAGE } from "@/lib/premium-pack.ts";
import OfflinePackCard from "@/components/offline-pack-card.tsx";
import RestoreAccessForm from "@/components/restore-access-form.tsx";
import PassportProgress from "@/components/passport/passport-progress.tsx";
import { pickFeatured } from "@/convex/lib/featured.ts";
import LocalityFilter from "./_components/locality-filter.tsx";
import ValleyGuide from "./_components/valley-guide.tsx";

function FeaturedGrid() {
  const saved = useSavedGuide();
  const catalog = useCatalog();
  const live = useQuery(api.businesses.featuredByCategory, {});
  // Live list is already ranked by the server. Offline, rank the saved guide the same way.
  const featured = useMemo<(BusinessCardData & { profileViews: number })[]>(
    () => live ?? (saved ? pickFeatured(saved, catalog, (b) => ({ avgRating: b.avgRating, ratingCount: b.ratingCount, views: b.profileViews })) : []),
    [live, saved, catalog],
  );
  const businesses = live ?? saved ?? undefined;
  const { t } = useTranslation();

  if (businesses === undefined) {
    return (
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) =>
        <Skeleton key={i} className="aspect-[4/5] w-full rounded-2xl" />
        )}
      </div>);

  }

  if (featured.length === 0) {
    return (
      <Empty className="rounded-2xl border border-dashed">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Store />
          </EmptyMedia>
          <EmptyTitle>{t("home.empty")}</EmptyTitle>
          
        </EmptyHeader>
        



        
      </Empty>);

  }

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {featured.map((b, i) =>
      <motion.div
        key={b._id}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: i * 0.06, duration: 0.4, ease: "easeOut" }}>
        
          <BusinessCard business={b} views={b.profileViews} />
        </motion.div>
      )}
    </div>);

}

function CategoryButtons() {
  const unlocked = useUnlocked();
  const navigate = useNavigate();
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const catalog = useCatalog();
  const { t } = useTranslation();
  const { categoryLabel } = useCatalogText();
  const lp = useLocalePath();

  const open = (id: string) => {
    if (unlocked || FREE_CATEGORIES.includes(id)) {
      navigate(lp(`/categoria/${id}`));
      return;
    }
    setPending(id);
    setPaywallOpen(true);
  };

  return (
    <>
      {/* Auto-fill: the number of categories changes from "Mi panel". */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))]">
        {catalog.map((c) => {
          const isOpen = unlocked || FREE_CATEGORIES.includes(c.slug);
          return (
            <button
              key={c.slug}
              type="button"
              onClick={() => open(c.slug)}
              className={cn(
                "relative flex min-w-0 flex-col items-center gap-1.5 rounded-xl border bg-card px-2 pb-2.5 pt-4 text-center shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-md cursor-pointer"
              )}>
              
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
                <CategoryIcon slug={c.slug} className="size-4.5" />
              </span>
              <span className="w-full break-words text-xs font-medium leading-tight">{categoryLabel(c)}</span>
              <span className="absolute right-1.5 top-1.5 text-muted-foreground">
                {!unlocked && FREE_CATEGORIES.includes(c.slug) ? (
                  <span className="rounded-full bg-primary px-1.5 py-px text-[8px] font-semibold uppercase tracking-wide text-primary-foreground">
                    {t("home.free")}
                  </span>
                ) : isOpen ? (
                  <Unlock className="size-3 text-primary" />
                ) : (
                  <Lock className="size-3" />
                )}
              </span>
            </button>);

        })}
      </div>
      <PaywallDialog
        open={paywallOpen}
        onOpenChange={setPaywallOpen}
        onUnlocked={() => pending && navigate(lp(`/categoria/${pending}`))} />
      
    </>);

}

function SupportBanner() {
  const unlocked = useUnlocked();
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [donateOpen, setDonateOpen] = useState(false);
  const { t } = useTranslation();
  const lp = useLocalePath();
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {!unlocked &&
      <div className="flex flex-col justify-between gap-3 rounded-2xl bg-primary p-5 text-primary-foreground">
          <div>
            <p className="font-serif text-xl font-semibold">{t("support.title")}</p>
            <p className="text-sm opacity-90">{t("support.description")}</p>
          </div>
          <Button
          size="lg"
          onClick={() => setPaywallOpen(true)}
          className="bg-primary-foreground text-primary hover:bg-primary-foreground/90">
          
            <Unlock className="size-4" /> {t("support.unlock")}
          </Button>
          <div className="border-t border-primary-foreground/20 pt-3">
            <RestoreAccessForm tone="onPrimary" />
          </div>
        </div>
      }
      <div className={cn("flex flex-col justify-between gap-3 rounded-2xl border bg-card p-5", unlocked && "sm:col-span-2")}>
        <div>
          <p className="flex items-center gap-2 font-serif text-xl font-semibold">
            <Heart className="size-5 text-primary" /> {t("support.heading")}
          </p>
          <p className="text-sm text-muted-foreground">
            <Trans
              i18nKey="support.text"
              components={{
                link: <Link to={lp("/donantes")} className="font-medium text-primary underline-offset-4 hover:underline" />,
              }}
            />
          </p>
        </div>
        <Button size="lg" variant="secondary" onClick={() => setDonateOpen(true)}>
          <Heart className="size-4" /> {t("support.donate")}
        </Button>
      </div>
      <PaywallDialog open={paywallOpen} onOpenChange={setPaywallOpen} />
      <DonationDialog open={donateOpen} onOpenChange={setDonateOpen} />
    </div>);

}

export default function Index() {
  const { t, i18n } = useTranslation();
  const homeTexts = useQuery(api.homeTexts.get);
  // Admin-edited hero copy; falls back to the built-in text while loading, offline or when blank.
  const lang = (["es", "en", "fr"] as const).find((l) => i18n.language.startsWith(l)) ?? "es";
  const heroTitle = homeTexts?.title[lang] || t("home.title");
  const heroSubtitle = homeTexts?.subtitle[lang] || t("home.subtitle");
  return (
    <div>
      <section className="relative overflow-hidden">
        <img src={HERO_IMAGE} alt="" className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/40 to-black/75" />
        <div className="relative mx-auto max-w-6xl px-4 pb-14 pt-16 sm:pb-20 sm:pt-24">
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="flex items-center gap-2 text-sm font-medium uppercase tracking-[0.2em] text-amber-200">
            
            <MapPinned className="size-4" /> {t("home.eyebrow")}
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: "easeOut" }}
            className="max-w-2xl pt-3 font-serif text-4xl font-semibold text-balance text-white sm:text-6xl">
            
            {heroTitle}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2, ease: "easeOut" }}
            className="max-w-xl pt-4 text-lg text-white/85">
            {heroSubtitle}
          </motion.p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl space-y-10 px-4 py-10">
        <div className="space-y-4">
          <div>
            <h2 className="font-serif text-3xl font-semibold">{t("home.categories")}</h2>
            <p className="text-muted-foreground">{t("home.categoriesHint")}</p>
          </div>
          <CategoryButtons />
        </div>

        <LocalityFilter />

        <ValleyGuide />

        <SupportBanner />

        <OfflinePackCard />

        <PassportProgress />

        <div className="space-y-4">
          <div>
            <h2 className="font-serif text-3xl font-semibold">{t("home.featured")}</h2>
            <p className="text-muted-foreground">{t("home.featuredHint")}</p>
          </div>
          <FeaturedGrid />
        </div>
      </section>
    </div>);

}