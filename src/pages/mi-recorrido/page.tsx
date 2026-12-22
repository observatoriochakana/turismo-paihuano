import { useState } from "react";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Compass, MapPinned, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty.tsx";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog.tsx";
import { SignInButton } from "@/components/ui/signin.tsx";
import BusinessCard from "@/components/business-card.tsx";
import { useLocalePath } from "@/hooks/use-locale-path.ts";
import { useLikeGuest, type LikeGuest } from "@/hooks/use-like-guest.ts";
import RouteMap, { type RoutePin } from "./_components/route-map.tsx";

function ClearButton({ guest }: { guest: LikeGuest | undefined }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const clear = useMutation(api.route.clear).withOptimisticUpdate((store, args) => {
    store.setQuery(api.route.list, { guest: args.guest }, []);
  });
  const handleClear = async () => {
    try {
      await clear({ guest });
      toast.success(t("route.cleared"));
    } catch {
      toast.error(t("route.error"));
    }
  };
  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)} className="text-destructive hover:text-destructive">
        <Trash2 className="size-4" /> {t("route.clear")}
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("route.clearTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("route.clearText")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("route.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleClear()} className="bg-destructive text-white hover:bg-destructive/90">
              {t("route.clear")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function RouteContent({ guest }: { guest: LikeGuest | undefined }) {
  const { t } = useTranslation();
  const lp = useLocalePath();
  const items = useQuery(api.route.list, { guest });

  if (items === undefined) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-72 w-full rounded-2xl sm:h-96" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[4/5] w-full rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (items === null) return <RouteInvite />;

  if (items.length === 0) {
    return (
      <Empty className="rounded-2xl border border-dashed bg-card/60 py-16">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MapPinned />
          </EmptyMedia>
          <EmptyTitle>{t("route.empty")}</EmptyTitle>
          <EmptyDescription>{t("route.emptyHint")}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild>
            <Link to={lp("/")}>
              <Compass className="size-4" /> {t("route.explore")}
            </Link>
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  const pins: RoutePin[] = items.flatMap((b) =>
    b.location ? [{ id: b._id, name: b.name, locality: b.locality, location: b.location }] : [],
  );

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <RouteMap pins={pins} />
        {pins.length < items.length && (
          <p className="text-xs text-muted-foreground">{t("route.noPin", { count: items.length - pins.length })}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{t("route.count", { count: items.length })}</p>
        <ClearButton guest={guest} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((b, i) => (
          <motion.div
            key={b._id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i * 0.05, 0.4), duration: 0.35, ease: "easeOut" }}
          >
            <BusinessCard business={b} />
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function RouteInvite() {
  const { t } = useTranslation();
  return (
    <Empty className="rounded-2xl border border-dashed bg-card/60 py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <MapPinned />
        </EmptyMedia>
        <EmptyTitle>{t("route.inviteTitle")}</EmptyTitle>
        <EmptyDescription>{t("route.inviteText")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <SignInButton size="lg" signInText={t("route.signIn")} />
      </EmptyContent>
    </Empty>
  );
}

export default function RoutePage() {
  const { t } = useTranslation();
  const { isAuthenticated, isLoading } = useConvexAuth();
  // Visitors who unlocked the guide with their email use the route without an account.
  const guest = useLikeGuest();
  const canSave = isAuthenticated || guest !== undefined;
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <div className="space-y-3">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-primary">{t("route.eyebrow")}</p>
        <h1 className="font-serif text-4xl font-semibold text-balance sm:text-5xl">{t("route.title")}</h1>
        <p className="max-w-xl text-muted-foreground">{t("route.description")}</p>
      </div>
      {isLoading ? (
        <Skeleton className="h-72 w-full rounded-2xl sm:h-96" />
      ) : canSave ? (
        <RouteContent guest={guest} />
      ) : (
        <RouteInvite />
      )}
    </div>
  );
}
