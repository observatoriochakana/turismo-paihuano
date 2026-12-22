import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { useIntlLocale, useTerm } from "@/hooks/use-term.ts";
import { Droplets, Moon, Sparkles, Sunset, Thermometer, Wind } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { moonPhase, tonight } from "@/lib/moon.ts";
import { usePaihuanoWeather } from "@/lib/weather.ts";
import { cn } from "@/lib/utils.ts";
import { describeWeather, rateSky } from "@/lib/sky.ts";

// Moon drawn with two discs: a dark one slides over the lit one.
// Southern hemisphere: the waxing moon is lit on the left side.
function MoonDisc({ illumination, waxing }: { illumination: number; waxing: boolean }) {
  const shift = illumination * 100 * (waxing ? 1 : -1);
  return (
    <div className="relative size-20 shrink-0 overflow-hidden rounded-full bg-amber-50 shadow-[0_0_40px_rgba(253,230,138,0.35)]">
      <div
        className="absolute inset-0 rounded-full bg-[#1b1f3a]"
        style={{ transform: `translateX(${shift}%)` }}
      />
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: typeof Wind; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <Icon className="size-4 text-amber-200/80" />
      <span className="text-white/70">{label}</span>
      <span className="ml-auto font-medium text-white">{value}</span>
    </div>
  );
}

const LEVEL_STYLES = ["bg-white/15 text-white", "bg-amber-200/20 text-amber-100", "bg-emerald-300/20 text-emerald-100", "bg-emerald-300/30 text-emerald-50"];

export default function SkyWidget({ className }: { className?: string }) {
  const { data: weather, isError } = usePaihuanoWeather();
  const moon = moonPhase(tonight());
  const sky = rateSky(weather?.nightCloudCover ?? null, moon.illumination);
  const condition = weather ? describeWeather(weather.code, weather.isDay) : null;
  const { t } = useTranslation();
  const term = useTerm();
  const intl = useIntlLocale();

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      // Fixed night-sky palette in both light and dark mode, like looking up at the Elqui sky.
      className={cn(
        "relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#141834] via-[#232a55] to-[#3b2c4f] p-5 text-white shadow-lg sm:p-6",
        className,
      )}
    >
      <div className="pointer-events-none absolute inset-0 opacity-60 [background-image:radial-gradient(1px_1px_at_12%_20%,white,transparent),radial-gradient(1px_1px_at_70%_15%,white,transparent),radial-gradient(1.5px_1.5px_at_85%_60%,white,transparent),radial-gradient(1px_1px_at_35%_75%,white,transparent),radial-gradient(1px_1px_at_55%_40%,white,transparent),radial-gradient(1px_1px_at_20%_90%,white,transparent)]" />
      <div className="relative space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-amber-200">{t("sky.eyebrow")}</p>
            <h2 className="font-serif text-2xl font-semibold">{t("sky.title")}</h2>
          </div>
          <Sparkles className="size-6 shrink-0 text-amber-200" />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {/* Weather now */}
          <div className="space-y-3 rounded-2xl bg-white/5 p-4 backdrop-blur-sm">
            {weather && condition ? (
              <>
                <div className="flex items-center gap-3">
                  <condition.Icon className="size-10 text-amber-200" />
                  <div>
                    <p className="font-serif text-4xl font-semibold leading-none">{weather.temperature}°C</p>
                    <p className="pt-1 text-sm text-white/80">{t("sky.now", { label: term(condition.label) })}</p>
                  </div>
                </div>
                <div className="space-y-1.5 text-sm">
                  <Stat icon={Wind} label={t("sky.wind")} value={`${weather.wind} km/h`} />
                  <Stat icon={Droplets} label={t("sky.humidity")} value={`${weather.humidity}%`} />
                  {weather.sunset && <Stat icon={Sunset} label={t("sky.sunset")} value={weather.sunset} />}
                  {weather.nightMin !== null && (
                    <Stat icon={Thermometer} label={t("sky.nightMin")} value={`${weather.nightMin}°C`} />
                  )}
                </div>
              </>
            ) : isError ? (
              <p className="text-sm text-white/80">{t("sky.error")}</p>
            ) : (
              <div className="space-y-3">
                <Skeleton className="h-10 w-32 bg-white/10" />
                <Skeleton className="h-20 w-full bg-white/10" />
              </div>
            )}
          </div>

          {/* Moon and sky outlook */}
          <div className="space-y-3 rounded-2xl bg-white/5 p-4 backdrop-blur-sm">
            <div className="flex items-center gap-4">
              <MoonDisc illumination={moon.illumination} waxing={moon.waxing} />
              <div>
                <p className="flex items-center gap-1.5 font-serif text-xl font-semibold">
                  <Moon className="size-4 text-amber-200" /> {term(moon.name)}
                </p>
                <p className="text-sm text-white/80">{t("sky.lit", { pct: Math.round(moon.illumination * 100) })}</p>
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-white/70">{t("sky.tonight")}</span>
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", LEVEL_STYLES[sky.level])}>
                  {term(sky.label)}
                </span>
              </p>
              <p className="text-sm text-white/80">{term(sky.detail)}</p>
              {weather?.nightCloudCover != null && (
                <p className="text-xs text-white/60">{t("sky.clouds", { pct: weather.nightCloudCover })}</p>
              )}
            </div>
          </div>
        </div>
        {weather && (
          <p className="text-xs text-white/50">
            {t("sky.updated", {
              time: new Date(weather.fetchedAt).toLocaleTimeString(intl, { hour: "2-digit", minute: "2-digit" }),
            })}
          </p>
        )}
      </div>
    </motion.section>
  );
}
