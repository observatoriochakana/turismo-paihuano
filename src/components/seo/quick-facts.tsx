import type { LucideIcon } from "lucide-react";
import { CalendarClock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useIntlLocale } from "@/hooks/use-term.ts";

export type QuickFact = { key: string; icon: LucideIcon; label: string; value: React.ReactNode };

// Direct-answer summary (what, where, how to get there, best time, practical data)
// placed near the top of guides so readers and AI answer engines can quote it.
export default function QuickFacts({ title, facts, updated }: { title: string; facts: QuickFact[]; updated?: string }) {
  const { t } = useTranslation();
  const intl = useIntlLocale();
  if (facts.length === 0) return null;
  return (
    <section aria-labelledby="quick-facts" className="rounded-2xl border bg-card p-5">
      <h2 id="quick-facts" className="pb-3 font-serif text-xl font-semibold">
        {title}
      </h2>
      <dl className="grid gap-3 sm:grid-cols-2">
        {facts.map(({ key, icon: Icon, label, value }) => (
          <div key={key} className="flex min-w-0 gap-3">
            <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0">
              <dt className="text-sm font-medium">{label}</dt>
              <dd className="break-words text-sm text-muted-foreground">{value}</dd>
            </div>
          </div>
        ))}
      </dl>
      {updated && (
        <p className="flex items-center gap-1.5 pt-4 text-xs text-muted-foreground">
          <CalendarClock className="size-3.5" aria-hidden />
          {t("seo.updated")}{" "}
          <time dateTime={updated}>
            {new Date(updated).toLocaleDateString(intl, { day: "numeric", month: "long", year: "numeric" })}
          </time>
        </p>
      )}
    </section>
  );
}
