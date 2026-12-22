import { useMutation, useQuery } from "convex/react";
import { Eye, EyeOff, Gift } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty.tsx";
import { useRequiredAdminPassword } from "@/lib/admin-session.ts";

// Admin view of everyone who signed the donor wall, with their private email.
export default function DonorsManager() {
  const adminPassword = useRequiredAdminPassword();
  const donors = useQuery(api.donors.listForAdmin, { adminPassword });
  const setHidden = useMutation(api.donors.setHidden);

  if (donors === undefined) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-serif text-2xl font-semibold">Donantes</h2>
        <p className="text-sm text-muted-foreground">
          Personas que se registraron tras donar. En el muro público solo se ve el nombre.
        </p>
      </div>
      {donors.length === 0 ? (
        <Empty className="rounded-2xl border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Gift />
            </EmptyMedia>
            <EmptyTitle>Aún no hay donantes</EmptyTitle>
            <EmptyDescription>Aparecerán aquí cuando alguien complete el formulario de donación.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="divide-y rounded-2xl border bg-card">
          {donors.map((d) => (
            <li key={d._id} className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 truncate font-medium">
                  {d.name} {d.hidden && <Badge variant="secondary">Oculto</Badge>}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {d.email} · {new Date(d._creationTime).toLocaleDateString("es-CL")}
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  await setHidden({ id: d._id, hidden: !d.hidden, adminPassword });
                  toast.success(d.hidden ? "Visible en el muro" : "Oculto del muro");
                }}
              >
                {d.hidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                {d.hidden ? "Mostrar" : "Ocultar"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
