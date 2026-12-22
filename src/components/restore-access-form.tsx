import { useState } from "react";
import { useMutation } from "convex/react";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { api } from "@/convex/_generated/api.js";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { setSubscriberEmail, unlockAccess } from "@/lib/access.ts";
import { getDeviceId } from "@/lib/device-id.ts";
import { cn } from "@/lib/utils.ts";

type RestoreAccessFormProps = {
  onUnlocked?: () => void;
  // "onPrimary" renders light-on-brand for the home banner.
  tone?: "default" | "onPrimary";
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RestoreAccessForm({ onUnlocked, tone = "default" }: RestoreAccessFormProps) {
  const { t } = useTranslation();
  const claim = useMutation(api.subscribers.claimDevice);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onPrimary = tone === "onPrimary";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) {
      setError(t("checkout.emailInvalid"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await claim({ email: email.trim(), deviceId: await getDeviceId() });
      if (res.ok) {
        setSubscriberEmail(res.email);
        unlockAccess();
        toast.success(t("paywall.unlocked"));
        onUnlocked?.();
      } else {
        setError(t(`restore.${res.reason}`));
      }
    } catch {
      setError(t("restore.error"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-1.5" noValidate>
      <p className={cn("flex items-center gap-1.5 text-sm font-medium", onPrimary && "text-primary-foreground")}>
        <KeyRound className="size-4" /> {t("restore.title")}
      </p>
      <div className="flex gap-2">
        <Input
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="ejemplo@gmail.com"
          value={email}
          aria-label={t("restore.title")}
          aria-invalid={error !== null}
          onChange={(e) => {
            setEmail(e.target.value);
            setError(null);
          }}
          className={cn(
            "min-w-0",
            onPrimary &&
              "border-primary-foreground/40 bg-primary-foreground/10 text-primary-foreground placeholder:text-primary-foreground/60",
          )}
        />
        <Button
          type="submit"
          disabled={busy}
          variant={onPrimary ? "secondary" : "default"}
          className="shrink-0"
        >
          {busy && <Spinner />} {t("restore.submit")}
        </Button>
      </div>
      {error && (
        <p
          role="alert"
          className={cn(
            "text-xs",
            onPrimary ? "rounded-md bg-primary-foreground/15 px-2 py-1 text-primary-foreground" : "text-destructive",
          )}
        >
          {error}
        </p>
      )}
    </form>
  );
}
