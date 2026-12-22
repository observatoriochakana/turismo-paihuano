import { useState } from "react";
import { Authenticated, AuthLoading, Unauthenticated, useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { format } from "date-fns";
import { enUS, es, fr } from "date-fns/locale";
import { useTranslation } from "react-i18next";
import { CloudUpload, MessageSquare, PencilLine } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { useAuth } from "@/hooks/use-auth.ts";
import { useOnline } from "@/lib/offline-cache.ts";
import { useSavedReviews } from "@/lib/premium-pack.ts";
import { queueReview, sameKey, usePendingReviews } from "@/lib/review-queue.ts";
import { Button } from "@/components/ui/button.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { SignInButton } from "@/components/ui/signin.tsx";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty.tsx";
import StarRating from "@/components/star-rating.tsx";

const MAX = 500;

type ReviewTarget = { businessId: Id<"businesses">; businessName: string };

function PendingNotice() {
  const { t } = useTranslation();
  return (
    <div className="flex items-start gap-2 rounded-2xl border border-primary/30 bg-primary/10 p-4 text-sm">
      <CloudUpload className="size-4 shrink-0 translate-y-0.5 text-primary" />
      <p>{t("reviews.pending")}</p>
    </div>
  );
}

function ReviewForm({ businessId, businessName, ownerSub }: ReviewTarget & { ownerSub: string }) {
  const online = useOnline();
  const mine = useQuery(api.reviews.myReview, { businessId });
  const create = useMutation(api.reviews.create);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const { t } = useTranslation();

  // Without signal the check never answers, so let the tourist write anyway.
  if (mine === undefined && online) return <Skeleton className="h-40 w-full rounded-2xl" />;
  if (mine) {
    return (
      <div className="rounded-2xl border bg-muted/50 p-4 text-sm text-muted-foreground">
        {t("reviews.already")}
      </div>
    );
  }

  const saveOffline = () => {
    queueReview({ businessId, businessName, rating, text: text.trim(), ownerSub, queuedAt: new Date().toISOString() });
    toast.success(t("reviews.pending"));
  };

  const submit = async () => {
    if (rating === 0) return toast.error(t("reviews.pickRating"));
    if (!text.trim()) return toast.error(t("reviews.writeComment"));
    if (!navigator.onLine) return saveOffline();
    setSaving(true);
    try {
      await create({ businessId, rating, text });
      toast.success(t("reviews.thanks"));
      setRating(0);
      setText("");
    } catch (error) {
      if (error instanceof ConvexError) {
        toast.error((error.data as { message: string }).message);
      } else if (!navigator.onLine) {
        // The signal dropped while sending.
        saveOffline();
      } else {
        toast.error(t("reviews.failed"));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border bg-card p-4">
      <p className="text-sm font-medium">{t("reviews.yourRating")}</p>
      <StarRating value={rating} onChange={setRating} size="lg" />
      <Textarea
        rows={4}
        maxLength={MAX}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("reviews.placeholder")}
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          {text.length}/{MAX}
        </span>
        <Button onClick={submit} disabled={saving}>
          {saving && <Spinner />} {t("reviews.publish")}
        </Button>
      </div>
    </div>
  );
}

function ReviewFeed({ businessId }: { businessId: Id<"businesses"> }) {
  const live = useQuery(api.reviews.listPublic, { businessId });
  const saved = useSavedReviews(businessId);
  const online = useOnline();
  // Offline, paid visitors read the reviews saved with the premium pack.
  const reviews = live ?? saved ?? (online ? undefined : []);
  const { t, i18n } = useTranslation();
  const isEn = i18n.language === "en";
  const isFr = i18n.language === "fr";

  if (reviews === undefined) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-2xl" />
        ))}
      </div>
    );
  }
  if (reviews.length === 0) {
    return (
      <Empty className="rounded-2xl border border-dashed">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MessageSquare />
          </EmptyMedia>
          <EmptyTitle>{t("reviews.empty")}</EmptyTitle>
          <EmptyDescription>{t("reviews.emptyHint")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <ul className="space-y-3">
      {reviews.map((r) => (
        <li key={r._id} className="space-y-2 rounded-2xl border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
                {r.authorName.charAt(0).toUpperCase()}
              </span>
              <div>
                <p className="text-sm font-semibold">{r.authorName}</p>
                <p className="text-xs text-muted-foreground">
                  {format(
                    new Date(r.createdAt),
                    isEn ? "MMMM d, yyyy, HH:mm" : isFr ? "d MMMM yyyy, HH:mm" : "d 'de' MMMM yyyy, HH:mm",
                    { locale: isEn ? enUS : isFr ? fr : es },
                  )}
                </p>
              </div>
            </div>
            <StarRating value={r.rating} />
          </div>
          <p className="whitespace-pre-line break-words text-sm">{r.text}</p>
        </li>
      ))}
    </ul>
  );
}

function WriteReview(target: ReviewTarget) {
  const [open, setOpen] = useState(false);
  const sub = useAuth().user?.profile.sub;
  const { t } = useTranslation();
  const isPending = usePendingReviews().some((p) => sub && sameKey(p, { businessId: target.businessId, ownerSub: sub }));
  if (isPending) return <PendingNotice />;
  if (open && sub) return <ReviewForm {...target} ownerSub={sub} />;
  return (
    <Button size="lg" onClick={() => setOpen(true)}>
      <PencilLine className="size-4" /> {t("reviews.write")}
    </Button>
  );
}

export default function ReviewsSection(target: ReviewTarget) {
  const { businessId } = target;
  const { t } = useTranslation();
  return (
    <section id="opinar" className="scroll-mt-20 space-y-4 pt-10">
      <h2 className="font-serif text-2xl font-semibold">{t("reviews.title")}</h2>
      <AuthLoading>
        <Skeleton className="h-11 w-32 rounded-md" />
      </AuthLoading>
      <Unauthenticated>
        <div className="flex flex-col items-start gap-3 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {t("reviews.signIn")}
          </p>
          <SignInButton size="lg" signInText={t("reviews.write")} />
        </div>
      </Unauthenticated>
      <Authenticated>
        <WriteReview {...target} />
      </Authenticated>
      <ReviewFeed businessId={businessId} />
    </section>
  );
}
