import { useState } from "react";
import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useLocalePath } from "@/hooks/use-locale-path.ts";
import { CheckCircle2, ExternalLink, Heart } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { DONATION_URL } from "@/lib/access.ts";

type Step = "intro" | "form" | "done";

type DonationDialogProps = { open: boolean; onOpenChange: (open: boolean) => void };

export default function DonationDialog({ open, onOpenChange }: DonationDialogProps) {
  const register = useMutation(api.donors.register);
  const { t } = useTranslation();
  const lp = useLocalePath();
  const [step, setStep] = useState<Step>("intro");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);

  const close = (o: boolean) => {
    onOpenChange(o);
    if (!o) {
      setStep("intro");
      setName("");
      setEmail("");
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return toast.error(t("donate.errName"));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return toast.error(t("donate.errEmail"));
    setSaving(true);
    try {
      await register({ name, email });
      setStep("done");
    } catch (error) {
      toast.error(error instanceof ConvexError ? (error.data as { message: string }).message : t("donate.errSave"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="items-center text-center">
          <div className="grid size-14 place-items-center rounded-full bg-primary/15 text-primary">
            {step === "done" ? <CheckCircle2 className="size-6" /> : <Heart className="size-6" />}
          </div>
          <DialogTitle className="font-serif text-2xl">
            {t(step === "done" ? "donate.thanks" : "donate.title")}
          </DialogTitle>
          <DialogDescription>
            {step === "intro" && t("donate.intro")}
            {step === "form" && t("donate.form")}
            {step === "done" && t("donate.done")}
          </DialogDescription>
        </DialogHeader>

        {step === "intro" && (
          <div className="space-y-2">
            <Button asChild size="lg" className="h-12 w-full text-base">
              <a href={DONATION_URL} target="_blank" rel="noopener noreferrer" onClick={() => setStep("form")}>
                <ExternalLink className="size-5" /> {t("donate.pay")}
              </a>
            </Button>
            <Button variant="ghost" className="w-full" onClick={() => setStep("form")}>
              {t("donate.already")}
            </Button>
          </div>
        )}

        {step === "form" && (
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="donor-name">{t("donate.name")}</Label>
              <Input id="donor-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="María González" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="donor-email">{t("donate.email")}</Label>
              <Input
                id="donor-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="maria@gmail.com"
              />
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={saving}>
              {saving && <Spinner />} {t("donate.confirm")}
            </Button>
            <Button asChild variant="ghost" className="w-full">
              <a href={DONATION_URL} target="_blank" rel="noopener noreferrer">
                {t("donate.reopen")}
              </a>
            </Button>
          </form>
        )}

        {step === "done" && (
          <Button asChild size="lg" className="w-full" onClick={() => close(false)}>
            <Link to={lp("/donantes")}>{t("donate.wall")}</Link>
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
