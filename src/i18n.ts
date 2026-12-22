import i18n from "i18next";
import { initReactI18next } from "react-i18next";

// Locale metadata with display information
export const SUPPORTED_LOCALES = {
  es: { code: "es", emoji: "🇨🇱", short: "ES", name: "Spanish", nativeName: "Español", dir: "ltr" },
  en: { code: "en", emoji: "🇺🇸", short: "EN", name: "English", nativeName: "English", dir: "ltr" },
  fr: { code: "fr", emoji: "🇫🇷", short: "FR", name: "French", nativeName: "Français", dir: "ltr" },
} as const;

export const DEFAULT_LOCALE: keyof typeof SUPPORTED_LOCALES = "es";

export const SUPPORTED_LOCALES_ARRAY = Object.keys(SUPPORTED_LOCALES) as Array<keyof typeof SUPPORTED_LOCALES>;
export type SupportedLocale = keyof typeof SUPPORTED_LOCALES;

export function isSupportedLocale(locale: string | undefined): locale is SupportedLocale {
  return !!locale && SUPPORTED_LOCALES_ARRAY.includes(locale as SupportedLocale);
}

function readSavedLocale(): SupportedLocale | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = localStorage.getItem("locale");
    return stored && isSupportedLocale(stored) ? stored : null;
  } catch {
    // localStorage might be disabled (private browsing, etc.)
    return null;
  }
}

// Saved locale from localStorage (computed once at module load)
export const SAVED_LOCALE = readSavedLocale();
export const SAVED_OR_DEFAULT_LOCALE: SupportedLocale = SAVED_LOCALE ?? DEFAULT_LOCALE;

// Language in use right now (updates when the visitor switches), for links without a prefix.
export function activeLocale(): SupportedLocale {
  return isSupportedLocale(i18n.language) ? i18n.language : SAVED_OR_DEFAULT_LOCALE;
}

// Set locale in path - handles all locale routing logic
export function setLocaleInPath(locale: string, pathname: string, search: string = "", hash: string = ""): string {
  const targetLocale = isSupportedLocale(locale) ? locale : SAVED_OR_DEFAULT_LOCALE;
  if (pathname === "/") return `/${targetLocale}${search}${hash}`;

  const segments = pathname.split("/").filter(Boolean);
  const firstSegmentLowercase = segments[0]?.toLowerCase();
  if (firstSegmentLowercase && isSupportedLocale(firstSegmentLowercase)) {
    segments[0] = targetLocale;
    return `/${segments.join("/")}${search}${hash}`;
  }
  return `/${targetLocale}${pathname}${search}${hash}`;
}

// Utility function to change locale and update document attributes
export async function changeLocale(lng: SupportedLocale) {
  try {
    await i18n.changeLanguage(lng);
    document.documentElement.lang = lng;
    document.documentElement.dir = SUPPORTED_LOCALES[lng].dir ?? "ltr";
    try {
      localStorage.setItem("locale", lng);
    } catch {
      // localStorage might be disabled - fail silently
    }
  } catch (error) {
    console.error("Failed to change locale:", error);
    throw error;
  }
}

// Eagerly import all translation files - bundled at build time for instant access
const translationModules = import.meta.glob<{ default: Record<string, string> }>("./locales/*/*.json", {
  eager: true,
});

const resources: Record<string, Record<string, Record<string, string>>> = {};
for (const [path, module] of Object.entries(translationModules)) {
  const match = path.match(/\.\/locales\/([^/]+)\/([^/]+)\.json$/);
  if (match) {
    const [, lng, ns] = match;
    if (!resources[lng]) resources[lng] = {};
    resources[lng][ns] = module.default;
  }
}

void i18n.use(initReactI18next).init({
  resources,
  lng: SAVED_OR_DEFAULT_LOCALE,
  fallbackLng: DEFAULT_LOCALE,
  supportedLngs: SUPPORTED_LOCALES_ARRAY,
  defaultNS: "common",
  interpolation: { escapeValue: false },
  react: { useSuspense: true },
});

export default i18n;
