import { useMemo, useState } from "react";
import { useSelectedLocality } from "@/lib/locality-selection.ts";
import { useQuery } from "convex/react";
import { useTranslation } from "react-i18next";
import { motion } from "motion/react";
import { Lock, MapPin, Store, Unlock } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty.tsx";
import BusinessCard from "@/components/business-card.tsx";
import { useCatalogOptions } from "@/hooks/use-catalog-options.ts";
import { cn } from "@/lib/utils.ts";
import { useSavedGuide, withFallback } from "@/lib/offline-cache.ts";
import { useUnlocked } from "@/lib/access.ts";
import PaywallDialog from "@/components/paywall-dialog.tsx";
import NearMeButton from "@/components/near-me-button.tsx";
import { sortByDistance, useNearMe } from "@/lib/geo.ts";

function LocalityResults({ locality }: { locality: string }) {
  const saved = useSavedGuide();
  const businesses = withFallback(
    useQuery(api.businesses.listByLocality, { locality }),
    saved?.filter((b) => b.locality === locality),
  );
  const { state: nearMe } = useNearMe();
  const { t } = useTranslation();
  const results = useMemo(() => {
    if (!businesses) return [];
    if (nearMe.status === "on")
      return sortByDistance(businesses, nearMe.coords);
    return businesses.map((item) => ({ item, km: null }));
  }, [businesses, nearMe]);

  if (businesses === undefined) {
    return (
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="aspect-[4/5] w-full rounded-2xl" />
        ))}
      </div>
    );
  }

  if (businesses.length === 0) {
    return (
      <Empty className="rounded-2xl border border-dashed">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Store />
          </EmptyMedia>
          <EmptyTitle>{t("locality.empty", { locality })}</EmptyTitle>
          <EmptyDescription>
            {t("locality.emptyHint")}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="space-y-4">
      <NearMeButton />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {results.map(({ item: b, km }, i) => (
          <motion.div
            key={b._id}
            layout
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              delay: Math.min(i * 0.05, 0.5),
              duration: 0.35,
              ease: "easeOut",
            }}
          >
            <BusinessCard business={b} distanceKm={km} />
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export default function LocalityFilter() {
  const unlocked = useUnlocked();
  const [chosen, setSelected] = useSelectedLocality();
  // A saved choice only applies once the guide is unlocked.
  const selected = unlocked ? chosen : null;
  const [pending, setPending] = useState<string | null>(null);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const { t } = useTranslation();
  const { localities: rawLocalities } = useCatalogOptions();
  const localities = useMemo(
    () =>
      [...rawLocalities].sort((a, b) =>
        a.localeCompare(b, "es", { sensitivity: "base" }),
      ),
    [rawLocalities],
  );

  // Same access rule as categories: browsing by locality requires the guide unlock.
  const pick = (l: string) => {
    if (unlocked) return setSelected(l);
    setPending(l);
    setPaywallOpen(true);
  };

  const chip = (
    label: string,
    active: boolean,
    onClick: () => void,
    lockState: "none" | "locked" | "unlocked" = "none",
  ) => (
    <button
      key={label}
      type="button"
      onClick={onClick}
      className={cn(
        "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:px-4 sm:py-2 sm:text-sm",
        "inline-flex items-center gap-1.5",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-card hover:border-primary hover:bg-muted",
      )}
    >
      {label}
      {lockState === "locked" && <Lock className="size-3.5 text-red-500" />}
      {lockState === "unlocked" && (
        <Unlock
          className={cn(
            "size-3.5",
            active ? "text-emerald-200" : "text-emerald-500",
          )}
        />
      )}
    </button>
  );

  return (
    <div className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 font-serif text-3xl font-semibold">
          <MapPin className="size-6 text-primary" /> {t("locality.title")}
        </h2>
        <p className="text-muted-foreground">
          {t("locality.hint")}
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5 sm:gap-2">
        {chip(t("common.all"), selected === null, () =>
          setSelected(null),
        )}
        {localities.map((l) =>
          chip(
            l,
            selected === l,
            () => pick(l),
            unlocked ? "unlocked" : "locked",
          ),
        )}
      </div>
      {selected && unlocked && <LocalityResults locality={selected} />}
      <PaywallDialog
        open={paywallOpen}
        onOpenChange={setPaywallOpen}
        onUnlocked={() => pending && setSelected(pending)}
      />
    </div>
  );
}
