import { useTranslation } from "react-i18next";
import { LocateFixed, LocateOff, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { useNearMe } from "@/lib/geo.ts";

const MESSAGES = { denied: "near.denied", unavailable: "near.unavailable", error: "near.error" } as const;

// "Cerca de mí" toggle. Location is only requested when the tourist taps it.
export default function NearMeButton() {
  const { state, locate, turnOff } = useNearMe();
  const active = state.status === "on";
  const { t } = useTranslation();

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={active ? "default" : "secondary"}
          onClick={active ? turnOff : locate}
          disabled={state.status === "locating"}
          className="rounded-full"
        >
          {state.status === "locating" ? <Spinner /> : active ? <LocateFixed /> : <Navigation />}
          {t(state.status === "locating" ? "near.locating" : active ? "near.active" : "near.off")}
        </Button>
        {active && (
          <span className="text-xs text-muted-foreground">{t("near.sorted")}</span>
        )}
      </div>
      {(state.status === "denied" || state.status === "unavailable" || state.status === "error") && (
        <div className="flex items-start gap-2 rounded-xl bg-muted p-3 text-sm">
          <LocateOff className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="space-y-2">
            <p>{t(MESSAGES[state.status])}</p>
            {state.status !== "unavailable" && (
              <Button type="button" size="sm" variant="ghost" onClick={locate} className="h-7 px-2">
                {t("near.retry")}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
