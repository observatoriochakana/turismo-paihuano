import { useMutation, useQuery } from "convex/react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Eye, LayoutDashboard, Mail, MapPinned, MessageCircle, Store } from "lucide-react";
import { useLocalePath } from "@/hooks/use-locale-path.ts";
import FaqDialog from "./faq-dialog.tsx";
import { api } from "@/convex/_generated/api.js";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Button } from "@/components/ui/button.tsx";
import { WhatsappLogo } from "@phosphor-icons/react";
import { useRecordOncePerSession } from "@/hooks/use-record-once.ts";
import { useIntlLocale } from "@/hooks/use-term.ts";

const CONTACT_PHONE = "+56 9 7661 8133";
const CONTACT_EMAIL = "edicioneschakana@gmail.com";
const CONTACT_WHATSAPP = `https://wa.me/56976618133?text=${encodeURIComponent(
  "Quiero más información sobre la app de Turismo Paihuano Valle de Elqui.",
)}`;
const JOIN_WHATSAPP = `https://wa.me/56976618133?text=${encodeURIComponent(
  "Quiero agregar mi emprendimiento a la app Ruta Turismo Paihuano - Valle de Elqui",
)}`;

function GlobalVisits() {
  const recordVisit = useMutation(api.site.recordVisit);
  useRecordOncePerSession("app", () => recordVisit({}));
  const total = useQuery(api.site.totalVisits, {});
  const { t } = useTranslation();
  const intl = useIntlLocale();

  return (
    <p className="inline-flex items-center gap-2 text-sm">
      <Eye className="size-4 text-primary" />
      <span className="text-muted-foreground">{t("footer.visits")}</span>
      {total === undefined ? (
        <Skeleton className="h-4 w-10" />
      ) : (
        <span className="font-semibold tabular-nums">{total.toLocaleString(intl)}</span>
      )}
    </p>
  );
}

function Coverage() {
  const data = useQuery(api.businesses.coverage, {});
  const { t } = useTranslation();
  const intl = useIntlLocale();
  if (data === undefined) return <Skeleton className="h-4 w-48" />;
  const { businesses, localities } = data;
  return (
    <p className="flex items-start gap-2 text-xs leading-snug sm:text-sm">
      <Store className="mt-0.5 size-4 shrink-0 text-primary" />
      <span className="text-muted-foreground">
        <span className="font-semibold tabular-nums text-foreground">{businesses.toLocaleString(intl)}</span>{" "}
        {t("footer.businesses", { count: businesses })} {t("footer.in")}{" "}
        <span className="font-semibold tabular-nums text-foreground">{localities}</span>{" "}
        {t("footer.localities", { count: localities })}
      </span>
    </p>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h3>
      {children}
    </div>
  );
}

function PanelLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1 whitespace-nowrap align-middle font-medium transition-colors hover:text-foreground cursor-pointer"
    >
      <LayoutDashboard className="size-3.5" /> {label}
    </Link>
  );
}

export default function AppFooter() {
  const { t } = useTranslation();
  const lp = useLocalePath();
  return (
    <footer className="border-t bg-card/60">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
        <div className="space-y-2">
          <p className="flex items-center gap-2 font-serif text-lg font-semibold">
            <MapPinned className="size-5 shrink-0 text-primary" /> Ruta Local Paihuano - Valle de Elqui
          </p>
          <p className="text-sm text-muted-foreground">
            {t("footer.tagline")}
          </p>
          <div className="pt-2">
            <FaqDialog />
          </div>
        </div>
        <FooterColumn title={t("footer.contact")}>
          <div className="pb-3">
            <Button
              asChild
              className="h-11 rounded-full px-5 shadow-md shadow-primary/25 transition-transform hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/30"
            >
              <a href={JOIN_WHATSAPP} target="_blank" rel="noopener noreferrer" className="cursor-pointer">
                <WhatsappLogo weight="fill" className="size-5" /> {t("footer.join")}
              </a>
            </Button>
          </div>
          <a
            href={CONTACT_WHATSAPP}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline cursor-pointer"
          >
            <MessageCircle className="size-4" /> {t("footer.whatsapp")}
          </a>
          <p className="text-xs text-muted-foreground">{CONTACT_PHONE}</p>
          <div className="pt-2">
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="inline-flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline cursor-pointer"
            >
              <Mail className="size-4" /> {t("footer.email")}
            </a>
            <p className="text-xs text-muted-foreground">{CONTACT_EMAIL}</p>
          </div>
        </FooterColumn>
        <FooterColumn title={t("footer.stats")}>
          <Coverage />
          <GlobalVisits />
        </FooterColumn>
      </div>
      <div className="border-t">
        <div className="mx-auto flex max-w-6xl items-center justify-center px-4 py-4 text-xs text-muted-foreground">
          <p className="text-center">
            © {new Date().getFullYear()} Ruta Local Paihuano - Valle de Elqui -{" "}
            <a
              href="https://ediciones-chakana.onhercules.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium underline-offset-4 hover:text-foreground hover:underline cursor-pointer"
            >
              Ediciones Chakana
            </a>
            <span aria-hidden className="px-2">
              ·
            </span>
            <PanelLink to={lp("/panel")} label={t("nav.panel")} />
          </p>
        </div>
      </div>
    </footer>
  );
}
