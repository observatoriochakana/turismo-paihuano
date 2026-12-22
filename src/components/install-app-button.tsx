import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Monitor, Share, Smartphone, SquarePlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import { useInstallPrompt } from "@/lib/install-prompt.ts";

// Install CTA for the offline guide. Hidden once the app runs installed.
export default function InstallAppButton() {
  const { t } = useTranslation();
  const { mode, install, isMobile } = useInstallPrompt();
  const [helpOpen, setHelpOpen] = useState(false);
  if (mode === "hidden") return null;

  const handleClick = async () => {
    if (mode !== "prompt") {
      setHelpOpen(true);
      return;
    }
    try {
      if (await install()) toast.success(t("install.done"));
    } catch {
      toast.error(t("install.error"));
    }
  };

  const Icon = isMobile ? Smartphone : Monitor;
  const steps =
    mode === "manual-ios"
      ? [
          { icon: Share, text: t("install.iosStep1") },
          { icon: SquarePlus, text: t("install.iosStep2") },
        ]
      : [
          { icon: Share, text: t("install.safariStep1") },
          { icon: SquarePlus, text: t("install.safariStep2") },
        ];

  return (
    <div className="pt-2">
      <Button
        size="lg"
        onClick={() => void handleClick()}
        className="w-full cursor-pointer rounded-xl bg-gradient-to-r from-primary to-[oklch(0.5_0.16_30)] font-semibold shadow-md transition-transform hover:scale-[1.01] hover:shadow-lg sm:w-auto"
      >
        <Icon className="size-5" />
        {t(isMobile ? "install.mobile" : "install.desktop")}
      </Button>
      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t(isMobile ? "install.mobile" : "install.desktop")}</DialogTitle>
            <DialogDescription>{t("install.manualIntro")}</DialogDescription>
          </DialogHeader>
          <ol className="space-y-3">
            {steps.map((step, i) => (
              <li key={step.text} className="flex items-center gap-3 text-sm">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground">
                  {i + 1}
                </span>
                <step.icon className="size-5 shrink-0 text-primary" />
                <span>{step.text}</span>
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>
    </div>
  );
}
