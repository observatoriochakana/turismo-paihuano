import { useTranslation } from "react-i18next";
import { Stamp } from "lucide-react";
import { Progress } from "@/components/ui/progress.tsx";
import { useSavedGuide } from "@/lib/offline-cache.ts";
import { passportProgress, useStamps } from "@/lib/passport.ts";

// Progress of the "Pasaporte del Elqui". Uses the guide saved on the phone, so it works offline.
export default function PassportProgress() {
  const guide = useSavedGuide();
  const stamps = useStamps();
  const { t } = useTranslation();
  if (!guide) return null;
  const { done, total, pct } = passportProgress(stamps, guide);
  if (total === 0) return null;

  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center">
      <span className="grid size-12 shrink-0 -rotate-6 place-items-center rounded-full border-2 border-dashed border-primary text-primary">
        <Stamp className="size-6" />
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <p className="font-serif text-lg font-semibold">{t("passport.title")}</p>
          <p className="text-sm font-medium tabular-nums text-primary">
            {t("passport.progress", { done, total })}
          </p>
        </div>
        <Progress value={pct} className="h-2.5" />
        <p className="text-sm text-muted-foreground">
          {done === 0 ? t("passport.emptyHint") : done === total ? t("passport.complete") : t("passport.keepGoing")}
        </p>
      </div>
    </div>
  );
}
