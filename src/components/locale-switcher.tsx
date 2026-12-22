import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { Check, ChevronDown } from "lucide-react";
import { setLocaleInPath, SUPPORTED_LOCALES, SUPPORTED_LOCALES_ARRAY, type SupportedLocale } from "@/i18n.ts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { cn } from "@/lib/utils.ts";

// Pill group on larger screens, compact dropdown on phones (three pills do not fit next to the nav).
// Switching only changes the URL prefix; LocaleWrapper does the rest.
export default function LocaleSwitcher() {
  const { i18n, t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const current = SUPPORTED_LOCALES[i18n.language as SupportedLocale] ?? SUPPORTED_LOCALES.es;

  const change = (lng: SupportedLocale) => {
    if (lng === i18n.language) return;
    navigate(setLocaleInPath(lng, location.pathname, location.search, location.hash));
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={t("lang.label")}
          className="flex items-center gap-0.5 rounded-full border bg-card px-2 py-1 text-xs font-semibold cursor-pointer sm:hidden"
        >
          {current.short}
          <ChevronDown className="size-3" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {SUPPORTED_LOCALES_ARRAY.map((lng) => (
            <DropdownMenuItem key={lng} lang={lng} onSelect={() => change(lng)} className="cursor-pointer">
              <span aria-hidden>{SUPPORTED_LOCALES[lng].emoji}</span>
              {SUPPORTED_LOCALES[lng].nativeName}
              {i18n.language === lng && <Check className="ml-auto size-4" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <div role="group" aria-label={t("lang.label")} className="hidden items-center rounded-full border bg-card p-0.5 sm:flex">
        {SUPPORTED_LOCALES_ARRAY.map((lng) => {
          const meta = SUPPORTED_LOCALES[lng];
          const active = i18n.language === lng;
          return (
            <button
              key={lng}
              type="button"
              lang={lng}
              aria-pressed={active}
              aria-label={meta.nativeName}
              onClick={() => change(lng)}
              className={cn(
                "flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold transition-colors cursor-pointer",
                active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span aria-hidden>{meta.emoji}</span>
              {meta.short}
            </button>
          );
        })}
      </div>
    </>
  );
}
