import { useCallback } from "react";
import { useTranslation } from "react-i18next";

// Translates catalog values stored in Spanish (categories, subcategories, languages, weather).
// Spanish shows the original text; proper names without an entry stay unchanged.
export function useTerm() {
  const { t } = useTranslation("terms");
  return useCallback(
    (value: string) => t(value, { keySeparator: false, nsSeparator: false, defaultValue: value }),
    [t],
  );
}

const INTL_LOCALES: Record<string, string> = { en: "en-US", fr: "fr-FR" };

// Locale used for numbers and dates, eg 1.234 in Spanish and 1,234 in English.
export function useIntlLocale() {
  const { i18n } = useTranslation();
  return INTL_LOCALES[i18n.language] ?? "es-CL";
}
