import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useLocalePath } from "@/hooks/use-locale-path.ts";
import { ArrowLeft, Lock, Unlock } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import PaywallDialog from "@/components/paywall-dialog.tsx";
import RouteButton from "@/components/route/route-button.tsx";
import type { Id } from "@/convex/_generated/dataModel.d.ts";

type Props = { businessId: Id<"businesses">; name: string; categoryLabel?: string; photo?: string };

// Lock screen shown instead of the profile when the visitor has not paid.
export default function LockedProfile({ businessId, name, categoryLabel, photo }: Props) {
  const [paywallOpen, setPaywallOpen] = useState(false);
  const { t } = useTranslation();
  const lp = useLocalePath();
  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <Link to={lp("/")} className="inline-flex items-center gap-1 pb-4 text-sm text-muted-foreground hover:text-foreground cursor-pointer">
        <ArrowLeft className="size-4" /> {t("common.back")}
      </Link>
      <div className="relative overflow-hidden rounded-2xl border bg-muted">
        {photo && <img src={photo} alt="" className="absolute inset-0 size-full object-cover blur-xl scale-110 opacity-60" />}
        <div className="relative flex flex-col items-center gap-4 bg-background/70 px-6 py-16 text-center backdrop-blur-sm">
          <div className="grid size-14 place-items-center rounded-full bg-primary/15 text-primary">
            <Lock className="size-6" />
          </div>
          {categoryLabel && <p className="text-xs font-medium uppercase tracking-wider text-primary">{categoryLabel}</p>}
          <h1 className="font-serif text-3xl font-semibold text-balance">{name}</h1>
          <p className="max-w-md text-muted-foreground">
            {t("locked.message")}
          </p>
          <Button size="lg" className="h-12 px-6 text-base" onClick={() => setPaywallOpen(true)}>
            <Unlock className="size-5" /> {t("locked.cta")}
          </Button>
          <RouteButton businessId={businessId} />
        </div>
      </div>
      <PaywallDialog open={paywallOpen} onOpenChange={setPaywallOpen} />
    </div>
  );
}
