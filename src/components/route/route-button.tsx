import { useState } from "react";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { motion } from "motion/react";
import { MapPin, MapPinCheck } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { Button } from "@/components/ui/button.tsx";
import SignInInviteDialog from "@/components/route/sign-in-invite-dialog.tsx";
import { useLikeGuest } from "@/hooks/use-like-guest.ts";
import { cn } from "@/lib/utils.ts";

type Size = "lg" | "sm";

type Props = {
  businessId: Id<"businesses">;
  // "lg" for the profile page, "sm" for the compact card footer.
  size?: Size;
  className?: string;
};

const SIZE_CLASS: Record<Size, string> = {
  lg: "h-12 w-full sm:w-auto",
  sm: "h-9 w-full rounded-full text-xs",
};

// "Agregar a mi recorrido". Visible to everyone. Signed-in visitors and visitors who
// unlocked the guide with their email can save; everyone else gets an invitation.
export default function RouteButton({ businessId, size = "lg", className }: Props) {
  const { t } = useTranslation();
  const [inviteOpen, setInviteOpen] = useState(false);
  const { isAuthenticated, isLoading } = useConvexAuth();
  const guest = useLikeGuest();
  const canSave = isAuthenticated || guest !== undefined;

  const saved = useQuery(api.route.isSaved, canSave ? { businessId, guest } : "skip");
  const toggle = useMutation(api.route.toggle).withOptimisticUpdate((store, args) => {
    const queryArgs = { businessId: args.businessId, guest: args.guest };
    const current = store.getQuery(api.route.isSaved, queryArgs);
    if (typeof current === "boolean") store.setQuery(api.route.isSaved, queryArgs, !current);
  });

  const sizeClass = cn(SIZE_CLASS[size], className);

  if (isLoading) {
    return (
      <Button size={size} disabled className={sizeClass}>
        <MapPin className="size-4" /> {t("route.add")}
      </Button>
    );
  }

  if (!canSave) {
    return (
      <>
        <Button size={size} onClick={() => setInviteOpen(true)} className={sizeClass}>
          <MapPin className="size-4" /> {t("route.add")}
        </Button>
        <SignInInviteDialog open={inviteOpen} onOpenChange={setInviteOpen} />
      </>
    );
  }

  if (saved === undefined || saved === null) {
    return (
      <Button size={size} variant="secondary" disabled className={sizeClass}>
        <MapPin className="size-4" /> {t("route.add")}
      </Button>
    );
  }

  const handleClick = async () => {
    try {
      const added = await toggle({ businessId, guest });
      toast.success(added ? t("route.added") : t("route.removed"));
    } catch (error) {
      const message =
        error instanceof ConvexError && typeof error.data?.message === "string" ? error.data.message : t("route.error");
      toast.error(message);
    }
  };

  return (
    <Button
      size={size}
      variant={saved ? "secondary" : "default"}
      onClick={handleClick}
      aria-pressed={saved}
      className={cn(sizeClass, saved && "border-2 border-primary/60")}
    >
      <motion.span
        key={saved ? "on" : "off"}
        initial={{ scale: 0.6, rotate: -15 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 480, damping: 14 }}
        className="grid place-items-center"
      >
        {saved ? <MapPinCheck className="size-4 text-primary" /> : <MapPin className="size-4" />}
      </motion.span>
      {saved ? t("route.remove") : t("route.add")}
    </Button>
  );
}
