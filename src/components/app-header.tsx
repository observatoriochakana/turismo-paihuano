import { Link, NavLink } from "react-router-dom";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Compass, Gift, MapPinned, MoonStar } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog.tsx";
import SkyWidget from "./sky-widget.tsx";
import LocaleSwitcher from "./locale-switcher.tsx";
import { Authenticated } from "convex/react";
import { SignInButton } from "@/components/ui/signin.tsx";
import { cn } from "@/lib/utils.ts";
import { useLocalePath } from "@/hooks/use-locale-path.ts";

const NAV = [
  { to: "/", label: "nav.explore", icon: Compass, end: true },
  { to: "/donantes", label: "nav.donors", icon: Gift, end: false },
] as const;

const NAV_ITEM =
  "flex items-center gap-1.5 rounded-full px-1.5 py-1.5 text-sm font-medium transition-colors cursor-pointer min-[400px]:px-2 sm:px-3";

export default function AppHeader() {
  const [skyOpen, setSkyOpen] = useState(false);
  const { t } = useTranslation();
  const lp = useLocalePath();
  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4">
        <Link to={lp("/")} className="flex min-w-0 items-center gap-2 cursor-pointer">
          <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-black ring-1 ring-border">
            <img
              src="https://hercules-cdn.com/file_3719iMnr08OFWtzzbqtGS37w"
              alt=""
              aria-hidden
              className="size-full scale-150 object-cover"
            />
          </span>
          <span className="font-serif text-sm font-semibold leading-[1.1] tracking-tight min-[420px]:text-base sm:text-xl">
            Ruta Local Paihuano <span className="hidden lg:inline">- Valle de Elqui</span>
          </span>
        </Link>
        <nav className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={lp(to)}
              end={end}
              aria-label={t(label)}
              className={({ isActive }) =>
                cn(
                  NAV_ITEM,
                  isActive ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground",
                )
              }
            >
              <Icon className="size-4" />
              <span className="hidden lg:inline">{t(label)}</span>
            </NavLink>
          ))}
          {/* Visible to everyone; the page itself invites visitors to sign in. */}
          <NavLink
            to={lp("/mi-recorrido")}
            aria-label={t("nav.route")}
            className={({ isActive }) =>
              cn(
                NAV_ITEM,
                isActive ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground",
              )
            }
          >
            <MapPinned className="size-4" />
            <span className="hidden lg:inline">{t("nav.route")}</span>
          </NavLink>
          <button
            type="button"
            onClick={() => setSkyOpen(true)}
            aria-label={t("nav.sky")}
            className={cn(
              NAV_ITEM,
              skyOpen ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <MoonStar className="size-4" />
            <span className="hidden lg:inline">{t("nav.sky")}</span>
          </button>
          <Authenticated>
            {/* Icon only on phones so the language menu always fits. */}
            <SignInButton size="sm" variant="ghost" signOutText="" loadingText="…" className="rounded-full px-1.5 min-[400px]:px-2 sm:hidden" />
            <SignInButton
              size="sm"
              variant="ghost"
              signOutText={t("nav.signOut")}
              loadingText="..."
              className="hidden rounded-full px-3 sm:inline-flex"
            />
          </Authenticated>
          <span className="pl-1">
            <LocaleSwitcher />
          </span>
        </nav>
      </div>
      <Dialog open={skyOpen} onOpenChange={setSkyOpen}>
        {/* The widget brings its own night-sky card, so the dialog frame stays invisible. */}
        <DialogContent className="max-h-[90vh] overflow-y-auto border-0 bg-transparent p-0 shadow-none sm:max-w-2xl [&>button]:text-white">
          <DialogTitle className="sr-only">{t("nav.sky")}</DialogTitle>
          <SkyWidget />
        </DialogContent>
      </Dialog>
    </header>
  );
}
