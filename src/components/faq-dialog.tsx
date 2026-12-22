import { useState } from "react";
import { useQuery } from "convex/react";
import { useTranslation } from "react-i18next";
import Markdown from "react-markdown";
import { CircleHelp } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { isSupportedLocale } from "@/i18n.ts";

function FaqList() {
  const { t, i18n } = useTranslation();
  const locale = isSupportedLocale(i18n.language) ? i18n.language : "es";
  const faqs = useQuery(api.faqs.list, { locale });

  if (faqs === undefined) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }
  if (faqs.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CircleHelp />
          </EmptyMedia>
          <EmptyTitle>{t("faq.empty")}</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <Accordion type="single" collapsible className="w-full">
      {faqs.map((faq) => (
        <AccordionItem key={faq._id} value={faq._id}>
          <AccordionTrigger className="cursor-pointer text-base">{faq.question}</AccordionTrigger>
          <AccordionContent className="prose prose-sm max-w-none text-muted-foreground dark:prose-invert prose-a:text-primary">
            <Markdown
              components={{
                a: ({ href, children }) => (
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    {children}
                  </a>
                ),
              }}
            >
              {faq.answer}
            </Markdown>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

export default function FaqDialog() {
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();
  return (
    <>
      <Button size="sm" variant="secondary" className="rounded-full" onClick={() => setOpen(true)}>
        <CircleHelp className="size-4" /> {t("faq.button")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">{t("faq.title")}</DialogTitle>
            <DialogDescription>{t("faq.subtitle")}</DialogDescription>
          </DialogHeader>
          {/* Only subscribe while the dialog is open. */}
          {open && <FaqList />}
        </DialogContent>
      </Dialog>
    </>
  );
}
