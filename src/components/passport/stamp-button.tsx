import { useState } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "motion/react";
import { BadgeCheck, LocateOff, Stamp } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { formatDistance, type Coords } from "@/lib/geo.ts";
import { checkStamp, saveStamp, useStamps } from "@/lib/passport.ts";
import { useIntlLocale } from "@/hooks/use-term.ts";

type Status =
  | { kind: "idle" }
  | { kind: "locating" }
  | { kind: "far"; meters: number }
  | { kind: "denied" }
  | { kind: "unavailable" }
  | { kind: "error" };

type Props = { businessId: string; target: Coords };

// GPS-verified "Marcar como visitado". Location is asked only when the visitor taps.
export default function StampButton({ businessId, target }: Props) {
  const stamps = useStamps();
  const stampedAt = stamps[businessId];
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const { t } = useTranslation();
  const intl = useIntlLocale();

  const stamp = () => {
    if (!("geolocation" in navigator)) return setStatus({ kind: "unavailable" });
    setStatus({ kind: "locating" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const result = checkStamp({ lat: pos.coords.latitude, lng: pos.coords.longitude }, target);
        if (result.ok) {
          saveStamp(businessId);
          setStatus({ kind: "idle" });
        } else setStatus({ kind: "far", meters: result.meters });
      },
      (err) => setStatus({ kind: err.code === err.PERMISSION_DENIED ? "denied" : "error" }),
      // Fresh fix: a cached position from elsewhere must not stamp the passport.
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 },
    );
  };

  if (stampedAt) {
    return (
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 18 }}
        className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-primary/60 bg-primary/5 p-4"
      >
        <span className="grid size-11 shrink-0 -rotate-12 place-items-center rounded-full bg-primary text-primary-foreground">
          <BadgeCheck className="size-6" />
        </span>
        <div className="min-w-0">
          <p className="font-serif text-lg font-semibold">{t("passport.stamped")}</p>
          <p className="text-sm text-muted-foreground">
            {t("passport.stampedOn", { date: new Date(stampedAt).toLocaleDateString(intl, { dateStyle: "long" }) })}
          </p>
        </div>
      </motion.div>
    );
  }

  const message =
    status.kind === "far"
      ? t("passport.tooFar", { distance: formatDistance(status.meters / 1000) })
      : status.kind === "denied" || status.kind === "unavailable" || status.kind === "error"
        ? t(`near.${status.kind}`)
        : null;

  return (
    <div className="space-y-2 rounded-2xl border bg-card p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="font-serif text-lg font-semibold">{t("passport.title")}</p>
          <p className="text-sm text-muted-foreground">{t("passport.hint")}</p>
        </div>
        <Button onClick={stamp} disabled={status.kind === "locating"} className="shrink-0">
          {status.kind === "locating" ? <Spinner /> : <Stamp className="size-4" />}
          {t(status.kind === "locating" ? "passport.checking" : "passport.stamp")}
        </Button>
      </div>
      {message && (
        <p className="flex items-start gap-2 rounded-xl bg-muted p-3 text-sm">
          <LocateOff className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          {message}
        </p>
      )}
    </div>
  );
}
