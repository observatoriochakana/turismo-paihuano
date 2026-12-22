import { Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { DefaultProviders } from "./components/providers/default.tsx";
import LocaleWrapper from "./components/providers/locale-wrapper.tsx";
import { activeLocale, setLocaleInPath } from "./i18n.ts";
import AppLayout from "./components/app-layout.tsx";
import AuthCallback from "./pages/auth/Callback.tsx";
import Index from "./pages/Index.tsx";
import BusinessPage from "./pages/emprendimiento/page.tsx";
import PanelPage from "./pages/panel/page.tsx";
import CategoryPage from "./pages/categoria/page.tsx";
import DonorsPage from "./pages/donantes/page.tsx";
import RoutePage from "./pages/mi-recorrido/page.tsx";
import NotFound from "./pages/NotFound.tsx";
import { useServiceWorker } from "@/hooks/use-service-worker.ts";

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, search]);
  return null;
}

// Landing params (eg ?ref=) must survive the redirect from "/" to "/es" or "/en".
function RootRedirect() {
  const location = useLocation();
  return <Navigate to={setLocaleInPath(activeLocale(), "/", location.search, location.hash)} replace />;
}

export default function App() {
  useServiceWorker();
  return (
    <DefaultProviders>
      <BrowserRouter>
        <ScrollToTop />
        <Suspense fallback={<div></div>}>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route
              path="/:lng"
              element={
                <LocaleWrapper>
                  <AppLayout />
                </LocaleWrapper>
              }
            >
              <Route index element={<Index />} />
              <Route path="emprendimiento/:id" element={<BusinessPage />} />
              <Route path="panel" element={<PanelPage />} />
              <Route path="categoria/:id" element={<CategoryPage />} />
              <Route path="donantes" element={<DonorsPage />} />
              <Route path="mi-recorrido" element={<RoutePage />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </DefaultProviders>
  );
}
