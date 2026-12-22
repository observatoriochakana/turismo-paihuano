import { useConvex } from "convex/react";
import { formatDistanceToNow } from "date-fns";
import { enUS, es, fr } from "date-fns/locale";
import { useTranslation } from "react-i18next";
import { CloudCheck, CloudDownload, CloudOff } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Progress } from "@/components/ui/progress.tsx";
import { useUnlocked } from "@/lib/access.ts";
import { useOnline, useSavedGuide } from "@/lib/offline-cache.ts";
import { downloadPack, usePackState } from "@/lib/premium-pack.ts";
import InstallAppButton from "./install-app-button.tsx";

const DATE_LOCALES = { en: enUS, fr, es } as const;

// Shows paid visitors whether the guide is saved for areas without signal.
export default function OfflinePackCard() {
  const unlocked = useUnlocked();
  const pack = usePackState();
  const online = useOnline();
  const guide = useSavedGuide();
  const convex = useConvex();
  const { t, i18n } = useTranslation();
  if (!unlocked) return null;

  const locale = DATE_LOCALES[i18n.language as keyof typeof DATE_LOCALES] ?? es;
  const downloading = pack.status === "downloading";
  const pct = downloading && pack.total > 0 ? Math.round((pack.done / pack.total) * 100) : 0;
  const ready = pack.syncedAt !== null && !downloading;
  const Icon = downloading ? CloudDownload : ready ? CloudCheck : CloudOff;

  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground">
        <Icon className="size-6" />
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-serif text-lg font-semibold">{t("offline.title")}</p>
        <p className="text-sm text-muted-foreground">
          {downloading
            ? t("offline.downloading", { pct })
            : pack.status === "error"
              ? t("offline.error")
              : ready && pack.syncedAt
                ? t("offline.ready", {
                    time: formatDistanceToNow(new Date(pack.syncedAt), { addSuffix: true, locale }),
                  })
                : t("offline.pending")}
        </p>
        {downloading && <Progress value={pct} className="h-2" />}
        <InstallAppButton />
      </div>
      {!downloading && online && guide && (
        <Button variant="secondary" className="shrink-0" onClick={() => void downloadPack(convex, guide)}>
          <CloudDownload className="size-4" /> {t(ready ? "offline.update" : "offline.download")}
        </Button>
      )}
    </div>
  );
}
