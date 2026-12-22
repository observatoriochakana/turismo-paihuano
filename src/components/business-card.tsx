import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation } from "convex/react";
import { useTranslation } from "react-i18next";
import { BadgeCheck, Eye, ImageIcon, Lock, MapPin, Navigation } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { Badge } from "@/components/ui/badge.tsx";
import { RatingSummary } from "@/components/star-rating.tsx";
import PaywallDialog from "@/components/paywall-dialog.tsx";
import LikeButton from "@/components/like-button.tsx";
import RouteButton from "@/components/route/route-button.tsx";
import { useCatalogText, useCategory } from "@/hooks/use-catalog.ts";
import { formatPrice } from "@/lib/contact-links.ts";
import { formatDistance } from "@/lib/geo.ts";
import { isStaffDevice } from "@/lib/admin-session.ts";
import { useCategoryUnlocked } from "@/lib/access.ts";
import { useStamps } from "@/lib/passport.ts";
import { useLocalePath } from "@/hooks/use-locale-path.ts";

export type BusinessCardData = {
  _id: Id<"businesses">;
  name: string;
  subtitle: string;
  category: string;
  subcategory: string;
  locality?: string;
  photoUrls: string[];
  thumbUrl?: string | null;
  minPrice: number | null;
  avgRating: number;
  ratingCount: number;
};

type Props = {
  business: BusinessCardData;
  // Kilometres from the tourist, shown when "Cerca de mí" is active.
  distanceKm?: number | null;
  // Profile view count, shown only where the page asks for it (Destacados).
  views?: number;
};

export default function BusinessCard({ business, distanceKm, views }: Props) {
  const recordVisit = useMutation(api.businesses.recordVisit);
  const unlocked = useCategoryUnlocked(business.category);
  const navigate = useNavigate();
  const [paywallOpen, setPaywallOpen] = useState(false);
  const category = useCategory(business.category);
  const { t, i18n } = useTranslation();
  const { categoryLabel, subLabel } = useCatalogText();
  const lp = useLocalePath();
  const href = lp(`/emprendimiento/${business._id}`);
  // Light thumbnail first (also the only image available offline).
  const photo = business.thumbUrl ?? business.photoUrls[0];
  const stamped = !!useStamps()[business._id];

  const handleClick = (e: React.MouseEvent) => {
    // Payment check before opening: locked cards show the paywall instead.
    if (!unlocked) {
      e.preventDefault();
      setPaywallOpen(true);
      return;
    }
    if (!isStaffDevice()) void recordVisit({ id: business._id });
  };

  return (
    <>
      <div className="group flex h-full flex-col overflow-hidden rounded-2xl border bg-card shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg">
      <Link to={href} onClick={handleClick} className="block flex-1 cursor-pointer">
        <div className="relative aspect-[4/3] overflow-hidden bg-muted">
          {photo ? (
            <img
              src={photo}
              alt={business.name}
              loading="lazy"
              decoding="async"
              className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="grid size-full place-items-center text-muted-foreground">
              <ImageIcon className="size-8" />
            </div>
          )}
          <Badge className="absolute left-3 top-3 bg-background/90 text-foreground backdrop-blur">
            {subLabel(category, business.subcategory)}
          </Badge>
          {stamped && (
            <span className="absolute bottom-3 right-3 flex -rotate-6 items-center gap-1 rounded-full border-2 border-dashed border-primary-foreground bg-primary px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-primary-foreground shadow">
              <BadgeCheck className="size-3.5" /> {t("passport.stampedBadge")}
            </span>
          )}
          <LikeButton businessId={business._id} size="sm" className="absolute right-3 top-3" />
          {distanceKm != null ? (
            <Badge className="absolute bottom-3 left-3 gap-1 bg-secondary/90 text-secondary-foreground backdrop-blur">
              <Navigation className="size-3" /> {formatDistance(distanceKm)}
            </Badge>
          ) : (
            !unlocked && (
              <Badge className="absolute bottom-3 left-3 gap-1 bg-background/90 text-foreground backdrop-blur">
                <Lock className="size-3" /> {t("card.premium")}
              </Badge>
            )
          )}
        </div>
        <div className="space-y-1 p-4">
          <p className="flex min-w-0 items-center gap-1.5 text-xs font-medium uppercase tracking-wider">
            {category && <span className="shrink-0 text-primary">{categoryLabel(category)}</span>}
            {category && business.locality && <span aria-hidden className="text-muted-foreground/60">•</span>}
            {/* Place names stay untranslated (proper nouns). */}
            {business.locality && (
              <span className="flex min-w-0 items-center gap-0.5 text-muted-foreground">
                <MapPin className="size-3 shrink-0" />
                <span className="truncate">{business.locality}</span>
              </span>
            )}
          </p>
          <div className="flex items-start justify-between gap-2">
            <h3 className="min-w-0 truncate font-serif text-xl font-semibold">{business.name}</h3>
          </div>
          <RatingSummary avg={business.avgRating} count={business.ratingCount} />
          {business.subtitle && (
            <p className="break-words text-sm text-muted-foreground">{business.subtitle}</p>
          )}
          {business.minPrice !== null && (
            <p className="pt-1 text-sm">
              {t("card.from")} <span className="font-semibold">{formatPrice(business.minPrice)}</span>
            </p>
          )}
          {views !== undefined && (
            <p className="flex items-center gap-1.5 pt-1 text-sm text-muted-foreground">
              <Eye className="size-4 shrink-0 text-primary" />
              {t("card.visits")}:{" "}
              <span className="font-semibold text-foreground tabular-nums">
                {views.toLocaleString(i18n.language)}
              </span>
            </p>
          )}
        </div>
      </Link>
        {/* Outside the link so tapping it never opens the profile. */}
        <div className="px-4 pb-4">
          <RouteButton businessId={business._id} size="sm" />
        </div>
      </div>
      {!unlocked && (
        <PaywallDialog open={paywallOpen} onOpenChange={setPaywallOpen} onUnlocked={() => navigate(href)} />
      )}
    </>
  );
}
