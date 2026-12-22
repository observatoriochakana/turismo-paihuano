import { useTranslation } from "react-i18next";
import { MapPinned } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { SignInButton } from "@/components/ui/signin.tsx";

type Props = { open: boolean; onOpenChange: (open: boolean) => void };

// Shown when a visitor without an account tries to use "Mi recorrido".
export default function SignInInviteDialog({ open, onOpenChange }: Props) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="items-center text-center sm:text-center">
          <span className="grid size-14 place-items-center rounded-full bg-accent text-primary">
            <MapPinned className="size-7" />
          </span>
          <DialogTitle className="font-serif text-2xl">{t("route.inviteTitle")}</DialogTitle>
          <DialogDescription>{t("route.inviteText")}</DialogDescription>
        </DialogHeader>
        <SignInButton size="lg" className="w-full" signInText={t("route.signIn")} />
      </DialogContent>
    </Dialog>
  );
}
