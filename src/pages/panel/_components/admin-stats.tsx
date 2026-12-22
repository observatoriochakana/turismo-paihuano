import { useQuery } from "convex/react";
import { Eye, EyeOff, Globe, MousePointerClick, Store, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { Skeleton } from "@/components/ui/skeleton.tsx";

type StatsBusiness = { hidden?: boolean; draft?: boolean; visits: number; profileViews: number };

function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: number | undefined }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Icon className="size-4 text-primary" />
        <span className="truncate">{label}</span>
      </div>
      {value === undefined ? (
        <Skeleton className="mt-2 h-7 w-16" />
      ) : (
        <p className="pt-1 font-serif text-2xl font-semibold tabular-nums">{value.toLocaleString("es-CL")}</p>
      )}
    </div>
  );
}

export default function AdminStats({ businesses }: { businesses: StatsBusiness[] }) {
  const appVisits = useQuery(api.site.totalVisits, {});
  const sum = (pick: (b: StatsBusiness) => number) => businesses.reduce((acc, b) => acc + pick(b), 0);

  const stats = [
    { icon: Users, label: "Visitas a la app", value: appVisits },
    { icon: Eye, label: "Vistas de perfiles", value: sum((b) => b.profileViews) },
    { icon: MousePointerClick, label: "Clics de afiliados", value: sum((b) => b.visits) },
    { icon: Store, label: "Emprendimientos", value: businesses.length },
    { icon: Globe, label: "Publicados", value: businesses.filter((b) => !b.hidden && !b.draft).length },
    { icon: EyeOff, label: "Ocultos", value: businesses.filter((b) => b.hidden).length },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {stats.map((s) => (
        <Stat key={s.label} {...s} />
      ))}
    </div>
  );
}
