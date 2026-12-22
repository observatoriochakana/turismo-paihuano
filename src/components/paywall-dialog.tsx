import { useState } from "react";
import { ArrowLeft, CheckCircle2, CreditCard, Globe, Info, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useAction, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api.js";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import RestoreAccessForm from "@/components/restore-access-form.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import { FOREIGN_PAYMENT_URL, PAYMENT_URL, savePendingCheckout, unlockAccess } from "@/lib/access.ts";

type PaywallDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUnlocked?: () => void;
};

type Step = "choose" | "foreign" | "paid";

const BENEFITS = ["paywall.benefit1", "paywall.benefit2", "paywall.benefit3"] as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FOREIGN_TIPS = [
  {
    en: "To pay with your international card, Mercado Pago may ask for an ID number. Please enter the placeholder number 99.999.999-9, or your passport number without letters if the system allows it.",
    es: "Para pagar con tu tarjeta internacional, Mercado Pago podría solicitarte un número de identificación. Por favor, ingresa el número ficticio 99.999.999-9 o tu número de pasaporte sin letras si el sistema lo permite.",
  },
  {
    en: "Make sure to select the 'Credit Card' option, since foreign debit cards are usually rejected by the local system.",
    es: "Asegúrate de seleccionar la opción 'Tarjeta de Crédito', ya que las tarjetas de débito extranjeras suelen ser rechazadas por el sistema local.",
  },
];

function ForeignInstructions({ onBack, onPay, busy }: { onBack: () => void; onPay: () => void; busy: boolean }) {
  const { t, i18n } = useTranslation();
  // Spanish keeps the bilingual tips (tourists often browse in Spanish); English and French show English only.
  const bilingual = i18n.language === "es";
  return (
    <>
      <DialogHeader className="items-center text-center">
        <div className="grid size-14 place-items-center rounded-full bg-primary/15 text-primary">
          <Globe className="size-6" />
        </div>
        <DialogTitle className="font-serif text-2xl">{t("paywall.foreignTitle")}</DialogTitle>
        <DialogDescription>{t("paywall.foreignDescription")}</DialogDescription>
      </DialogHeader>
      <ol className="space-y-3">
        {FOREIGN_TIPS.map((tip, i) => (
          <li key={tip.en} className="flex gap-3 rounded-xl border bg-muted/50 p-3 text-sm">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              {i + 1}
            </span>
            <div className="space-y-1.5">
              <p className="font-medium">{tip.en}</p>
              {bilingual && <p className="text-muted-foreground">{tip.es}</p>}
            </div>
          </li>
        ))}
      </ol>
      <div className="space-y-2">
        <Button size="lg" className="h-12 w-full text-base" onClick={onPay} disabled={busy}>
          {busy ? <Spinner /> : <CreditCard className="size-5" />} {t("paywall.foreignPay")}
        </Button>
        <Button variant="ghost" className="w-full" onClick={onBack}>
          <ArrowLeft /> {t("paywall.foreignBack")}
        </Button>
      </div>
    </>
  );
}

export default function PaywallDialog({ open, onOpenChange, onUnlocked }: PaywallDialogProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>("choose");
  const [paidUrl, setPaidUrl] = useState(PAYMENT_URL);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState(false);
  const [busy, setBusy] = useState(false);
  // Automatic checkout once the Mercado Pago secret is configured; plain link otherwise.
  const automatic = useQuery(api.mercadopago.isConfigured, open ? {} : "skip") ?? false;
  const createCheckout = useAction(api.mercadopago.createCheckout);

  const emailValid = EMAIL_RE.test(email.trim());

  // Fallback: open the static link and let the tourist confirm by hand.
  const openLink = (url: string) => {
    window.open(url, "_blank", "noopener,noreferrer");
    setPaidUrl(url);
    setStep("paid");
  };

  const startCheckout = async () => {
    if (!emailValid) {
      setEmailError(true);
      setStep("choose");
      return;
    }
    setBusy(true);
    try {
      const { checkoutId, initPoint } = await createCheckout({
        email: email.trim(),
        returnUrl: window.location.href.split("#")[0],
      });
      savePendingCheckout(checkoutId);
      // Same tab, so Mercado Pago's back_urls bring the tourist straight back here.
      window.location.assign(initPoint);
    } catch (error) {
      setBusy(false);
      const detail = error instanceof ConvexError ? (error.data as { message: string }).message : undefined;
      toast.error(t("checkout.startFailed"), detail ? { description: detail } : undefined);
    }
  };

  const pay = (foreign: boolean) => {
    if (automatic) void startCheckout();
    else openLink(foreign ? FOREIGN_PAYMENT_URL : PAYMENT_URL);
  };

  const confirm = () => {
    unlockAccess();
    toast.success(t("paywall.unlocked"));
    onOpenChange(false);
    onUnlocked?.();
  };

  // The form already unlocked and toasted.
  const confirmRestored = () => {
    onOpenChange(false);
    onUnlocked?.();
  };

  const goForeign = () => {
    if (automatic && !emailValid) {
      setEmailError(true);
      return;
    }
    setStep("foreign");
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) setStep("choose");
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        {step === "foreign" ? (
          <ForeignInstructions onBack={() => setStep("choose")} onPay={() => pay(true)} busy={busy} />
        ) : (
          <>
            <DialogHeader className="items-center text-center">
              <div className="grid size-14 place-items-center rounded-full bg-primary/15 text-primary">
                <Lock className="size-6" />
              </div>
              <DialogTitle className="font-serif text-2xl">{t("paywall.title")}</DialogTitle>
              <DialogDescription>
                {t("paywall.description")}
              </DialogDescription>
            </DialogHeader>
            <ul className="space-y-2 py-2">
              {BENEFITS.map((b) => (
                <li key={b} className="flex items-start gap-2 text-sm">
                  <CheckCircle2 className="size-4 shrink-0 translate-y-0.5 text-primary" /> {t(b)}
                </li>
              ))}
            </ul>
            {step === "choose" ? (
              <div className="space-y-3">
                {automatic && (
                  <div className="space-y-1.5">
                    <Label htmlFor="paywall-email" className="flex items-center gap-1.5">
                      <Mail className="size-4 text-primary" /> {t("checkout.emailLabel")}
                    </Label>
                    <Input
                      id="paywall-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="ejemplo@gmail.com"
                      value={email}
                      aria-invalid={emailError && !emailValid}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setEmailError(false);
                      }}
                    />
                    <p className={emailError && !emailValid ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
                      {emailError && !emailValid ? t("checkout.emailInvalid") : t("checkout.emailHint")}
                    </p>
                  </div>
                )}
                <Button
                  size="lg"
                  className="h-auto min-h-12 w-full whitespace-normal py-3 text-base"
                  onClick={() => pay(false)}
                  disabled={busy}
                >
                  {busy ? <Spinner /> : <CreditCard className="size-5 shrink-0" />} {t("paywall.payLocal")}
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  className="h-auto min-h-12 w-full whitespace-normal py-3 text-base"
                  onClick={goForeign}
                  disabled={busy}
                >
                  <Globe className="size-5 shrink-0" /> {t("paywall.payForeign")}
                </Button>
                <div className="border-t pt-3">
                  <RestoreAccessForm onUnlocked={confirmRestored} />
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="flex items-start gap-2 text-sm text-muted-foreground">
                  <Info className="size-4 shrink-0 translate-y-0.5" />
                  {t("paywall.comeBack")}
                </p>
                <Button size="lg" className="h-12 w-full text-base" onClick={confirm}>
                  <CheckCircle2 className="size-5" /> {t("paywall.iPaid")}
                </Button>
                <Button variant="ghost" className="w-full" asChild>
                  <a href={paidUrl} target="_blank" rel="noopener noreferrer">
                    {t("paywall.reopen")}
                  </a>
                </Button>
                <Button variant="ghost" className="w-full" onClick={() => setStep("choose")}>
                  <ArrowLeft /> {t("paywall.other")}
                </Button>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
