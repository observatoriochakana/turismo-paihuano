import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useLocalePath } from "@/hooks/use-locale-path.ts";
import { useIntlLocale, useTerm } from "@/hooks/use-term.ts";
import { Clock, Eye, PencilLine, Globe, Languages, Mail, MapPin, MessageCircle, Navigation, Phone, Snowflake, Sun, SearchX, Tag, Wallet, ChevronLeft, ChevronRight } from "lucide-react";
import PageBreadcrumbs from "@/components/seo/page-breadcrumbs.tsx";
import QuickFacts, { type QuickFact } from "@/components/seo/quick-facts.tsx";
import { lastUpdated } from "@/lib/structured-data.ts";
import NearbyBusinesses from "./_components/nearby-businesses.tsx";
import { useBusinessSeo } from "./_hooks/use-business-seo.ts";
import { FacebookLogo, InstagramLogo, TiktokLogo, YoutubeLogo } from "@phosphor-icons/react";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty.tsx";
import { useCatalogText, useCategory } from "@/hooks/use-catalog.ts";
import {
  directionsLink,
  emailLink,
  facebookLink,
  formatPrice,
  tiktokLink,
  youtubeLink,
  instagramLink,
  isWebLink,
  phoneLink,
  websiteLink,
  whatsappLink,
} from "@/lib/contact-links.ts";
import { cn } from "@/lib/utils.ts";
import { RatingSummary } from "@/components/star-rating.tsx";
import { useRecordOncePerSession } from "@/hooks/use-record-once.ts";
import { isStaffDevice } from "@/lib/admin-session.ts";
import ReviewsSection from "./_components/reviews-section.tsx";
import BusinessAbout from "./_components/business-about.tsx";
import { useOnline, useSavedGuide } from "@/lib/offline-cache.ts";
import { usePremiumReady } from "@/lib/premium-pack.ts";
import { useCategoryUnlocked } from "@/lib/access.ts";
import LockedProfile from "./_components/locked-profile.tsx";
import StampButton from "@/components/passport/stamp-button.tsx";
import LikeButton from "@/components/like-button.tsx";
import RouteButton from "@/components/route/route-button.tsx";

export default function BusinessPage() {
  const { id } = useParams<{ id: string }>();
  const live = useQuery(api.businesses.get, id ? { id: id as Id<"businesses"> } : "skip");
  const saved = useSavedGuide();
  const online = useOnline();
  const premiumReady = usePremiumReady();
  // Without signal the live query never answers, so show the copy saved on the phone.
  const business = live !== undefined ? live : (saved?.find((b) => b._id === id) ?? (online ? undefined : null));
  // Offline, full photos exist only in the premium pack; otherwise fall back to the light thumbnail.
  // Each photo keeps its storage id (when known) so it can carry its own "me gusta".
  const photos: { url: string; id?: string }[] = !business
    ? []
    : online || premiumReady
      ? (business.photos ?? business.photoUrls.map((url) => ({ url })))
      : business.thumbUrl
        ? [{ url: business.thumbUrl }]
        : [];
  const [activePhoto, setActivePhoto] = useState(0);
  const recordVisit = useMutation(api.businesses.recordVisit);
  const recordProfileView = useMutation(api.businesses.recordProfileView);
  const unlocked = useCategoryUnlocked(business?.category ?? "");
  const category = useCategory(business?.category ?? "");
  const { t } = useTranslation();
  const term = useTerm();
  const { categoryLabel: categoryText, subLabel } = useCatalogText();
  const intl = useIntlLocale();
  const lp = useLocalePath();
  // Only count real views of the full profile, not hits on the lock screen.
  useRecordOncePerSession(business && unlocked ? `profile:${business._id}` : null, () =>
    business ? recordProfileView({ id: business._id }) : Promise.resolve(),
  );
  const crumbs = useBusinessSeo(business, unlocked);

    if (business === undefined) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-6">
        <Skeleton className="aspect-[16/10] w-full rounded-2xl" />
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (business === null) {
    return (
      <Empty className="py-24">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <SearchX />
          </EmptyMedia>
          <EmptyTitle>{t("business.notFound")}</EmptyTitle>
          <EmptyDescription>{t("business.notFoundHint")}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild size="sm">
            <Link to={lp("/")}>{t("common.backHome")}</Link>
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  const categoryLabel = category ? categoryText(category) : undefined;
  if (!unlocked) {
    return (
      <LockedProfile businessId={business._id} name={business.name} categoryLabel={categoryLabel} photo={photos[0]?.url} />
    );
  }
  const has = (value?: string) => !!value?.trim();
  // Only contact options the admin filled in are shown.
  const actions = [
    has(business.phone) && { key: "phone", label: t("business.phone"), icon: Phone, href: phoneLink(business.phone ?? "") },
    has(business.whatsapp) && { key: "whatsapp", label: "WhatsApp", icon: MessageCircle, href: whatsappLink(business.whatsapp) },
    has(business.email) && { key: "email", label: "E-mail", icon: Mail, href: emailLink(business.email) },
    has(business.website) && { key: "web", label: t("business.website"), icon: Globe, href: websiteLink(business.website) },
    has(business.instagram) && { key: "instagram", label: "Instagram", icon: InstagramLogo, href: instagramLink(business.instagram ?? "") },
    has(business.facebook) && { key: "facebook", label: "Facebook", icon: FacebookLogo, href: facebookLink(business.facebook ?? "") },
    has(business.tiktok) && { key: "tiktok", label: "TikTok", icon: TiktokLogo, href: tiktokLink(business.tiktok ?? "") },
    has(business.youtube) && { key: "youtube", label: "YouTube", icon: YoutubeLogo, href: youtubeLink(business.youtube ?? "") },
    (business.location || has(business.address)) && {
      key: "directions",
      label: t("business.directions"),
      icon: MapPin,
      href: directionsLink(business.location, business.address),
    },
  ].filter((a) => a !== false);
  const showProducts = business.products.length > 0;
  const showInfo = has(business.summerHours) || has(business.winterHours) || business.languages.length > 0;
  const subText = subLabel(category, business.subcategory);
  const place = business.locality ? t("about.place", { locality: business.locality }) : t("about.placeNone");
  const facts: QuickFact[] = [
    { key: "what", icon: Tag, label: t("seo.factWhat"), value: [subText, categoryLabel].filter(Boolean).join(" · ") },
    { key: "where", icon: MapPin, label: t("seo.factWhere"), value: `${place}, Valle de Elqui` },
    ...(business.location || has(business.address)
      ? [
          {
            key: "how",
            icon: Navigation,
            label: t("seo.factHow"),
            value: (
              <a
                href={directionsLink(business.location, business.address)}
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                {t("seo.factHowLink")}
              </a>
            ),
          },
        ]
      : []),
    ...(business.minPrice !== null
      ? [{ key: "price", icon: Wallet, label: t("seo.factPrice"), value: formatPrice(business.minPrice) }]
      : []),
  ];

  const currentPhoto = photos[activePhoto] ?? photos[0];

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <PageBreadcrumbs crumbs={crumbs} />

      {currentPhoto && (
      <div className="relative flex h-[56vh] max-h-[520px] min-h-[260px] w-full items-center justify-center overflow-hidden rounded-2xl bg-muted">
        <img
          src={currentPhoto.url}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-45 blur-xl"
        />
        <img
          src={currentPhoto.url}
          alt={business.name}
          className="relative z-10 h-full w-full object-contain"
        />
        {photos.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Anterior"
              onClick={() => setActivePhoto((prev) => (prev - 1 + photos.length) % photos.length)}
              className="absolute left-3 top-1/2 z-20 -translate-y-1/2 cursor-pointer rounded-full bg-black/60 p-2 text-white backdrop-blur-sm transition hover:bg-black/80"
            >
              <ChevronLeft className="size-6" />
            </button>
            <button
              type="button"
              aria-label="Siguiente"
              onClick={() => setActivePhoto((prev) => (prev + 1) % photos.length)}
              className="absolute right-3 top-1/2 z-20 -translate-y-1/2 cursor-pointer rounded-full bg-black/60 p-2 text-white backdrop-blur-sm transition hover:bg-black/80"
            >
              <ChevronRight className="size-6" />
            </button>
          </>
        )}
        {currentPhoto.id && (
          <LikeButton
            businessId={business._id}
            target={currentPhoto.id}
            className="absolute right-3 top-3 z-20"
          />
        )}
      </div>
      )}

      {photos.length > 1 && (
      <div className="grid grid-cols-3 gap-2 pt-2">
        {photos.map(({ url, id: photoId }, i) => (
          <div key={url} className="relative">
            <button
              type="button"
              onClick={() => setActivePhoto(i)}
              className={cn(
                "block w-full overflow-hidden rounded-xl border-2 transition-all cursor-pointer",
                i === activePhoto ? "border-primary" : "border-transparent opacity-70 hover:opacity-100",
              )}
            >
              <img src={url} alt="" loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover" />
            </button>
            {photoId && (
              <LikeButton businessId={business._id} target={photoId} size="sm" className="absolute right-1.5 top-1.5" />
            )}
          </div>
        ))}
      </div>
      )}

      <div className="space-y-2 pt-6">
        <div className="flex flex-wrap gap-2">
          <Badge>{categoryLabel}</Badge>
          <Badge variant="secondary">{subLabel(category, business.subcategory)}</Badge>
        </div>
        <div className="flex items-start justify-between gap-3">
          <h1 className="min-w-0 font-serif text-3xl font-semibold sm:text-4xl">{business.name}</h1>
          <LikeButton businessId={business._id} variant="inline" className="mt-1 shrink-0" />
        </div>
        <RatingSummary avg={business.avgRating} count={business.ratingCount} />
        {has(business.subtitle) && <p className="break-words text-lg text-muted-foreground">{business.subtitle}</p>}
        <p className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-sm text-muted-foreground">
          <Eye className="size-4 text-primary" />
          {t("business.views")}{" "}
          <span className="font-semibold text-foreground tabular-nums">
            {business.profileViews.toLocaleString(intl)}
          </span>{" "}
          {t("business.times", { count: business.profileViews })}
        </p>
      </div>

      {actions.length > 0 && (
      <div className="grid grid-cols-2 gap-2 pt-6 sm:grid-cols-3">
        {actions.map(({ key, label, icon: Icon, href }) => (
          <Button key={key} asChild size="lg" variant={key === "whatsapp" ? "default" : "secondary"} className="h-12">
            <a
              href={href}
              target={isWebLink(href) ? "_blank" : undefined}
              rel="noopener noreferrer"
              onClick={() => !isStaffDevice() && void recordVisit({ id: business._id })}>
              <Icon className="size-4" /> {label}
            </a>
          </Button>
        ))}
      </div>
      )}

      <div className="space-y-4 pt-4">
        <RouteButton businessId={business._id} />
        {business.location && <StampButton businessId={business._id} target={business.location} />}
      </div>

      <Button asChild variant="ghost" className="mt-2 w-full sm:w-auto">
        <a href="#opinar">
          <PencilLine className="size-4" /> {t("reviews.write")}
        </a>
      </Button>

      <div className="pt-8">
        <QuickFacts title={t("seo.summary")} facts={facts} updated={lastUpdated(business)} />
      </div>

      {has(business.description) && (
        <p className="whitespace-pre-line pt-8 leading-relaxed">{business.description}</p>
      )}

      {(showProducts || showInfo) && (
      <div className={cn("grid gap-4 pt-8", showProducts && showInfo && "sm:grid-cols-2")}>
        {showProducts && (
        <section className="rounded-2xl border bg-card p-5">
          <h2 className="pb-3 font-serif text-xl font-semibold">{t(business.products.some((p) => p.price !== undefined) ? "business.productsPrices" : "business.products")}</h2>
          <ul className="divide-y">
            {business.products.map((p) => (
              <li key={p.name} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate">{p.name}</span>
                  {p.duration && (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="size-3" /> {p.duration}
                    </span>
                  )}
                </span>
                {p.price !== undefined && <span className="shrink-0 font-semibold">{formatPrice(p.price)}</span>}
              </li>
            ))}
          </ul>
        </section>
        )}

        {showInfo && (
        <section className="space-y-4 rounded-2xl border bg-card p-5">
          {(has(business.summerHours) || has(business.winterHours)) && (
            <h2 className="font-serif text-xl font-semibold">{t("business.hours")}</h2>
          )}
          {has(business.summerHours) && (
          <div className="flex gap-3">
            <Sun className="size-5 shrink-0 text-primary" />
            <div>
              <p className="text-sm font-medium">{t("business.summer")}</p>
              <p className="whitespace-pre-line text-sm text-muted-foreground">{business.summerHours}</p>
            </div>
          </div>
          )}
          {has(business.winterHours) && (
          <div className="flex gap-3">
            <Snowflake className="size-5 shrink-0 text-secondary dark:text-chart-2" />
            <div>
              <p className="text-sm font-medium">{t("business.winter")}</p>
              <p className="whitespace-pre-line text-sm text-muted-foreground">{business.winterHours}</p>
            </div>
          </div>
          )}
          {business.languages.length > 0 && (
          <div className="flex gap-3 border-t pt-4 first:border-t-0 first:pt-0">
            <Languages className="size-5 shrink-0 text-primary" />
            <div>
              <p className="text-sm font-medium">{t("category.languages")}</p>
              <p className="text-sm text-muted-foreground">{business.languages.map(term).join(", ")}</p>
            </div>
          </div>
          )}
        </section>
        )}
      </div>
      )}

      <div className="pt-8">
        <BusinessAbout
          name={business.name}
          categoryId={business.category}
          categoryLabel={categoryLabel}
          subcategory={subText}
          locality={business.locality}
          languages={business.languages}
        />
      </div>

      <NearbyBusinesses businessId={business._id} category={business.category} locality={business.locality} />

      <ReviewsSection businessId={business._id} businessName={business.name} />
    </div>
  );
}
