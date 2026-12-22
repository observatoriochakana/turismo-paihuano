import { useMutation, useQuery } from "convex/react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Flag, MessageSquare, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty.tsx";
import StarRating from "@/components/star-rating.tsx";
import { cn } from "@/lib/utils.ts";
import { useRequiredAdminPassword } from "@/lib/admin-session.ts";

export default function ReviewsManager({ businessId }: { businessId: Id<"businesses"> }) {
  const adminPassword = useRequiredAdminPassword();
  const reviews = useQuery(api.reviews.listForOwner, { businessId, adminPassword });
  const setReported = useMutation(api.reviews.setReported);

  if (reviews === undefined) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    );
  }
  if (reviews.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MessageSquare />
          </EmptyMedia>
          <EmptyTitle>Sin reseñas todavía</EmptyTitle>
          <EmptyDescription>Aquí verás los comentarios de los turistas.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const toggle = async (reviewId: Id<"reviews">, reported: boolean) => {
    await setReported({ reviewId, reported, adminPassword });
    toast.success(reported ? "Reseña reportada y ocultada" : "Reseña restaurada");
  };

  return (
    <ul className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
      {reviews.map((r) => (
        <li key={r._id} className={cn("space-y-2 rounded-xl border p-3", r.reported && "bg-muted/60 opacity-70")}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold">{r.authorName}</p>
              <p className="text-xs text-muted-foreground">
                {format(new Date(r.createdAt), "d MMM yyyy, HH:mm", { locale: es })}
              </p>
            </div>
            <StarRating value={r.rating} />
          </div>
          <p className="break-words text-sm">{r.text}</p>
          <div className="flex items-center justify-between gap-2">
            {r.reported ? <Badge variant="destructive">Reportada</Badge> : <span />}
            {r.reported ? (
              <Button size="sm" variant="ghost" onClick={() => toggle(r._id, false)}>
                <Undo2 className="size-4" /> Restaurar
              </Button>
            ) : (
              <Button size="sm" variant="ghost" className="text-destructive" onClick={() => toggle(r._id, true)}>
                <Flag className="size-4" /> Reportar
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
