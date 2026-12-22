import { useState } from "react";
import { useQuery } from "convex/react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { Heart, Gift } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty.tsx";
import DonationDialog from "@/components/donation-dialog.tsx";

const DONATION_INFO = [
  { title: "donors.whyTitle", text: "donors.whyText" },
  { title: "donors.whoTitle", text: "donors.whoText" },
  { title: "donors.howTitle", text: "donors.howText" },
] as const;

function DonorList() {
  const donors = useQuery(api.donors.wall, {});
  const { t } = useTranslation();

  if (donors === undefined) {
    return (
      <div className="flex flex-wrap justify-center gap-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-32 rounded-full" />
        ))}
      </div>
    );
  }

  if (donors.length === 0) {
    return (
      <Empty className="rounded-2xl border border-dashed">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Gift />
          </EmptyMedia>
          <EmptyTitle>{t("donors.empty")}</EmptyTitle>
          <EmptyDescription>{t("donors.emptyHint")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <ul className="flex flex-wrap justify-center gap-2">
      {donors.map((d, i) => (
        <motion.li
          key={d._id}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: Math.min(i * 0.03, 0.6), duration: 0.3, ease: "easeOut" }}
          className="flex items-center gap-2 rounded-full border bg-card px-4 py-2 text-sm font-medium shadow-sm"
        >
          <Heart className="size-3.5 fill-primary text-primary" />
          <span className="max-w-[14rem] truncate">{d.name}</span>
        </motion.li>
      ))}
    </ul>
  );
}

export default function DonorsPage() {
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10">
      <div className="space-y-3 text-center">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-primary">{t("donors.eyebrow")}</p>
        <h1 className="font-serif text-4xl font-semibold text-balance sm:text-5xl">{t("donors.title")}</h1>
        <p className="mx-auto max-w-xl text-muted-foreground">
          {t("donors.description")}
        </p>
      </div>
      <DonorList />
      <div className="flex justify-center">
        <Button size="lg" onClick={() => setOpen(true)}>
          <Heart className="size-4" /> {t("donors.cta")}
        </Button>
      </div>
      <DonationDialog open={open} onOpenChange={setOpen} />
      <section className="grid gap-4 pt-4 sm:grid-cols-3">
        {DONATION_INFO.map((item) => (
          <div key={item.title} className="space-y-2 rounded-2xl border bg-card p-5">
            <h2 className="font-serif text-lg font-semibold">{t(item.title)}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{t(item.text)}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
