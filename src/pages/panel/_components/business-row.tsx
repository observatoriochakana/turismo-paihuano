import { useMutation } from "convex/react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Eye, EyeOff, Pencil } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { RatingSummary } from "@/components/star-rating.tsx";
import { useCategory } from "@/hooks/use-catalog.ts";
import { useRequiredAdminPassword } from "@/lib/admin-session.ts";
import { cn } from "@/lib/utils.ts";
import ManageDialog from "./manage-dialog.tsx";

export type AdminBusiness = {
  _id: Id<"businesses">;
  name: string;
  category: string;
  subcategory: string;
  photoUrls: string[];
  hidden?: boolean;
  draft?: boolean;
  visits: number;
  profileViews: number;
  avgRating: number;
  ratingCount: number;
};

type BusinessRowProps = {
  business: AdminBusiness;
  onEdit: () => void;
  deleteButton: React.ReactNode;
};

export default function BusinessRow({ business: b, onEdit, deleteButton }: BusinessRowProps) {
  const adminPassword = useRequiredAdminPassword();
  const setHidden = useMutation(api.businesses.setHidden);
  const category = useCategory(b.category);

  const toggleHidden = async () => {
    await setHidden({ id: b._id, hidden: !b.hidden, adminPassword });
    toast.success(b.hidden ? "Ficha visible para los turistas" : "Ficha oculta de la guía");
  };

  return (
    <li className={cn("space-y-3 rounded-2xl border bg-card p-3", b.hidden && "bg-muted/50")}>
      <div className="flex items-start gap-3">
        <img
          src={b.photoUrls[0]}
          alt=""
          className={cn("size-16 shrink-0 rounded-xl object-cover", b.hidden && "opacity-50 grayscale")}
        />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="truncate font-semibold">{b.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {category?.label ?? "Sin categoría"} · {b.subcategory}
          </p>
          <div className="flex flex-wrap gap-1">
            {b.draft ? (
              <Badge variant="outline">Borrador</Badge>
            ) : b.hidden ? (
              <Badge variant="secondary">Oculto</Badge>
            ) : (
              <Badge>Publicado</Badge>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <RatingSummary avg={b.avgRating} count={b.ratingCount} />
        <span>
          <strong className="text-foreground tabular-nums">{b.profileViews.toLocaleString("es-CL")}</strong> vistas de perfil
        </span>
        <span>
          <strong className="text-foreground tabular-nums">{b.visits.toLocaleString("es-CL")}</strong> clics de afiliados
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1 border-t pt-2">
        {b.draft ? (
          <Button size="sm" variant="ghost" onClick={onEdit}>
            <Pencil className="size-4" /> Continuar editando
          </Button>
        ) : (
          <Button size="sm" variant="ghost" onClick={toggleHidden}>
            {b.hidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
            {b.hidden ? "Mostrar" : "Ocultar"}
          </Button>
        )}
        <div className="ml-auto flex items-center">
          <ManageDialog businessId={b._id} name={b.name} visits={b.visits} />
          {!b.hidden && !b.draft && (
            <Button asChild size="icon-sm" variant="ghost" aria-label="Ver ficha">
              <Link to={`/emprendimiento/${b._id}`}>
                <Eye className="size-4" />
              </Link>
            </Button>
          )}
          <Button size="icon-sm" variant="ghost" aria-label="Editar" onClick={onEdit}>
            <Pencil className="size-4" />
          </Button>
          {deleteButton}
        </div>
      </div>
    </li>
  );
}
