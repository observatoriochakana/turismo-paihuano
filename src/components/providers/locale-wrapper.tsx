import { activeLocale, changeLocale, isSupportedLocale, setLocaleInPath } from "@/i18n.ts";
import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useLocation, useParams } from "react-router-dom";

export default function LocaleWrapper({ children }: { children: ReactNode }) {
  const { lng } = useParams<{ lng: string }>();
  const { i18n } = useTranslation();
  const location = useLocation();

  // The ONLY place changeLocale is called: URL -> LocaleWrapper -> changeLocale
  useEffect(() => {
    if (lng && isSupportedLocale(lng) && i18n.language !== lng) {
      void changeLocale(lng);
    }
  }, [lng, i18n]);

  if (lng && lng !== lng.toLowerCase()) {
    return (
      <Navigate to={setLocaleInPath(lng.toLowerCase(), location.pathname, location.search, location.hash)} replace />
    );
  }

  // Old links without a prefix (eg /emprendimiento/123) get the saved/default locale prepended.
  if (!lng || !isSupportedLocale(lng)) {
    return (
      <Navigate to={setLocaleInPath(activeLocale(), location.pathname, location.search, location.hash)} replace />
    );
  }

  return <>{children}</>;
}
