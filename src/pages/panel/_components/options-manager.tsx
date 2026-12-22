import { useMutation, useQuery } from "convex/react";
import { Languages, MapPin } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { useRequiredAdminPassword } from "@/lib/admin-session.ts";
import type { OptionKind } from "@/convex/lib/options.ts";
import { AddNameForm, DeleteWithConfirm } from "./category-controls.tsx";

const SECTIONS: { kind: OptionKind; title: string; icon: LucideIcon; placeholder: string; noun: string }[] = [
  { kind: "language", title: "Idiomas", icon: Languages, placeholder: "Ej: Coreano", noun: "Idioma" },
  { kind: "locality", title: "Localidades", icon: MapPin, placeholder: "Ej: Quebrada de Pinto", noun: "Localidad" },
];

function OptionSection({ kind, title, icon: Icon, placeholder, noun }: (typeof SECTIONS)[number]) {
  const adminPassword = useRequiredAdminPassword();
  const items = useQuery(api.options.listForAdmin, { kind, adminPassword });
  const add = useMutation(api.options.add);
  const remove = useMutation(api.options.remove);

  return (
    <div className="space-y-3 rounded-2xl border bg-card p-4">
      <h3 className="flex items-center gap-2 font-serif text-lg font-semibold">
        <Icon className="size-5 text-primary" /> {title}
      </h3>
      <AddNameForm
        placeholder={placeholder}
        buttonLabel="Agregar"
        success={`${noun} agregado correctamente`}
        onAdd={(name) => add({ kind, name, adminPassword })}
      />
      {items === undefined ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="py-1 text-sm text-muted-foreground">Aún no hay {title.toLowerCase()}. Agrega el primero arriba.</p>
      ) : (
        <ul className="divide-y">
          {items.map((item) => (
            <li key={item.name} className="flex items-center gap-2 py-1.5 text-sm">
              <span className="min-w-0 flex-1 truncate">{item.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{item.businessCount} fichas</span>
              <DeleteWithConfirm
                name={item.name}
                linkedCount={item.businessCount}
                success={`${noun} eliminado`}
                onDelete={() => remove({ kind, name: item.name, adminPassword })}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Admin-managed idiomas and localidades used by the business form and filters.
export default function OptionsManager() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-serif text-2xl font-semibold">Idiomas y Localidades</h2>
        <p className="text-sm text-muted-foreground">
          Se usan en el formulario de fichas y en los filtros de la guía. Solo puedes eliminar los que no tienen
          emprendimientos asignados.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {SECTIONS.map((s) => (
          <OptionSection key={s.kind} {...s} />
        ))}
      </div>
    </div>
  );
}
