import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { motion } from "motion/react";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { useAuth } from "@/hooks/use-auth.ts";
import { useLikeGuest } from "@/hooks/use-like-guest.ts";
import { cn } from "@/lib/utils.ts";

export const BUSINESS_TARGET = "business";

type Props = {
  businessId: Id<"businesses">;
  // "business" for the emprendimiento itself, or a photo storage id.
  target?: string;
  // "overlay" sits on top of a photo; "inline" sits next to text.
  variant?: "overlay" | "inline";
  size?: "sm" | "md";
  className?: string;
};

export default function LikeButton({ businessId, target = BUSINESS_TARGET, variant = "overlay", size = "md", className }: Props) {
  const { t, i18n } = useTranslation();
  const { isAuthenticated } = useConvexAuth();
  const { signin } = useAuth();
  // Visitors who unlocked the guide with their email like without an account.
  const guest = useLikeGuest();
  const canLike = isAuthenticated || guest !== undefined;
  // Card and detail views share this subscription, so they always show the same state.
  const args = { businessId, guest };
  const summary = useQuery(api.likes.summary, args);
  const toggle = useMutation(api.likes.toggle).withOptimisticUpdate((store, mutationArgs) => {
    const queryArgs = { businessId: mutationArgs.businessId, guest: mutationArgs.guest };
    const current = store.getQuery(api.likes.summary, queryArgs);
    if (!current) return;
    const prev = current[mutationArgs.target] ?? { count: 0, liked: false };
    store.setQuery(api.likes.summary, queryArgs, {
      ...current,
      [mutationArgs.target]: { liked: !prev.liked, count: Math.max(0, prev.count + (prev.liked ? -1 : 1)) },
    });
  });

  // Offline (no answer from the server) the heart is simply not shown.
  if (summary === undefined) return null;
  const { count, liked } = summary[target] ?? { count: 0, liked: false };

  const handleClick = async (e: React.MouseEvent) => {
    // Cards are links: liking must not open the profile.
    e.preventDefault();
    e.stopPropagation();
    if (!canLike) {
      toast(t("likes.signIn"), { action: { label: t("likes.signInAction"), onClick: () => void signin() } });
      return;
    }
    try {
      await toggle({ businessId, target, guest });
    } catch (error) {
      const message =
        error instanceof ConvexError && typeof error.data?.message === "string" ? error.data.message : t("likes.error");
      toast.error(message);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={liked}
      aria-label={liked ? t("likes.unlike") : t("likes.like")}
      className={cn(
        "inline-flex items-center gap-1 rounded-full font-semibold tabular-nums transition-colors cursor-pointer",
        size === "sm" ? "h-7 px-2 text-xs" : "h-9 px-3 text-sm",
        variant === "overlay"
          ? "bg-black/45 text-white shadow-sm backdrop-blur-sm hover:bg-black/60"
          : "bg-muted text-foreground hover:bg-accent",
        className,
      )}
    >
      <motion.span
        key={liked ? "on" : "off"}
        initial={{ scale: liked ? 0.5 : 1 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 520, damping: 11 }}
        className="grid place-items-center"
      >
        <Heart
          className={cn(
            size === "sm" ? "size-3.5" : "size-4",
            liked && "fill-rose-500 text-rose-500",
          )}
        />
      </motion.span>
      <span>{count.toLocaleString(i18n.language)}</span>
    </button>
  );
}
