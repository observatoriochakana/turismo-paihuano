import { useCallback } from "react";
import { useParams } from "react-router-dom";
import { isSupportedLocale, SAVED_OR_DEFAULT_LOCALE } from "@/i18n.ts";

// Builds in-app links that keep the current language prefix: lp("/donantes") -> "/en/donantes".
export function useLocalePath() {
  const { lng } = useParams<{ lng: string }>();
  const locale = isSupportedLocale(lng) ? lng : SAVED_OR_DEFAULT_LOCALE;
  return useCallback((path: string) => (path === "/" ? `/${locale}` : `/${locale}${path}`), [locale]);
}
