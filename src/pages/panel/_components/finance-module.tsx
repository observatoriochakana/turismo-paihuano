import { useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Gift, Receipt, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart.tsx";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty.tsx";
import { formatPrice } from "@/lib/contact-links.ts";
import { useRequiredAdminPassword } from "@/lib/admin-session.ts";
import PaymentDialog from "./payment-dialog.tsx";
import { KIND_LABELS } from "../_lib/payment-kinds.ts";

const MONTHS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

const CHART_CONFIG = {
  subscription: { label: "Suscripciones", color: "var(--chart-1)" },
  donation: { label: "Donaciones", color: "var(--chart-2)" },
} satisfies ChartConfig;

function Total({ icon: Icon, label, value }: { icon: typeof Wallet; label: string; value: number }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Icon className="size-4 text-primary" /> {label}
      </p>
      <p className="pt-1 font-serif text-2xl font-semibold tabular-nums">{formatPrice(value)}</p>
    </div>
  );
}

export default function FinanceModule() {
  const adminPassword = useRequiredAdminPassword();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const records = useQuery(api.payments.listYear, { year, adminPassword });
  const yearly = useQuery(api.payments.yearlyTotals, { adminPassword });
  const remove = useMutation(api.payments.remove);

  const monthly = useMemo(() => {
    const rows = MONTHS.map((m) => ({ month: m, subscription: 0, donation: 0 }));
    for (const r of records ?? []) rows[Number(r.paidOn.slice(5, 7)) - 1][r.kind] += r.amount;
    return rows;
  }, [records]);

  const totals = monthly.reduce(
    (acc, m) => ({ subscription: acc.subscription + m.subscription, donation: acc.donation + m.donation }),
    { subscription: 0, donation: 0 },
  );
  const years = [...new Set([currentYear, ...(yearly ?? []).map((y) => y.year)])].sort((a, b) => b - a);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-semibold">Finanzas</h2>
          <p className="text-sm text-muted-foreground">Las compras con Mercado Pago se registran solas, con el correo del suscriptor.</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
            <SelectTrigger className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {years.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <PaymentDialog />
        </div>
      </div>

      {records === undefined ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Total icon={Receipt} label={`Suscripciones ${year}`} value={totals.subscription} />
          <Total icon={Gift} label={`Donaciones ${year}`} value={totals.donation} />
          <Total icon={Wallet} label={`Total ${year}`} value={totals.subscription + totals.donation} />
        </div>
      )}

      <section className="space-y-3 rounded-2xl border bg-card p-4">
        <h3 className="font-serif text-lg font-semibold">Por mes · {year}</h3>
        <ChartContainer config={CHART_CONFIG} className="h-64 w-full">
          <BarChart data={monthly} margin={{ left: 0, right: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={48}
              fontSize={11}
              tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="subscription" stackId="a" fill="var(--color-subscription)" radius={[0, 0, 4, 4]} />
            <Bar dataKey="donation" stackId="a" fill="var(--color-donation)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartContainer>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="py-2 font-medium">Mes</th>
                <th className="py-2 text-right font-medium">Suscripciones</th>
                <th className="py-2 text-right font-medium">Donaciones</th>
                <th className="py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y tabular-nums">
              {monthly.map((m) => (
                <tr key={m.month}>
                  <td className="py-1.5">{m.month}</td>
                  <td className="py-1.5 text-right">{formatPrice(m.subscription)}</td>
                  <td className="py-1.5 text-right">{formatPrice(m.donation)}</td>
                  <td className="py-1.5 text-right font-semibold">{formatPrice(m.subscription + m.donation)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border bg-card p-4">
        <h3 className="font-serif text-lg font-semibold">Por año</h3>
        {yearly === undefined ? (
          <Skeleton className="h-16 w-full" />
        ) : yearly.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aún no hay ingresos registrados.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="py-2 font-medium">Año</th>
                <th className="py-2 text-right font-medium">Suscripciones</th>
                <th className="py-2 text-right font-medium">Donaciones</th>
                <th className="py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y tabular-nums">
              {yearly.map((y) => (
                <tr key={y.year}>
                  <td className="py-1.5">{y.year}</td>
                  <td className="py-1.5 text-right">{formatPrice(y.subscription)}</td>
                  <td className="py-1.5 text-right">{formatPrice(y.donation)}</td>
                  <td className="py-1.5 text-right font-semibold">{formatPrice(y.subscription + y.donation)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="font-serif text-lg font-semibold">Registros de {year}</h3>
        {records === undefined ? (
          <Skeleton className="h-16 w-full rounded-2xl" />
        ) : records.length === 0 ? (
          <Empty className="rounded-2xl border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Receipt />
              </EmptyMedia>
              <EmptyTitle>Sin registros este año</EmptyTitle>
              <EmptyDescription>Usa "Registrar ingreso" cada vez que recibas un pago.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="divide-y rounded-2xl border bg-card">
            {records.map((r) => (
              <li key={r._id} className="flex items-center gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={r.kind === "donation" ? "secondary" : "default"}>{KIND_LABELS[r.kind]}</Badge>
                    <span className="font-semibold tabular-nums">{formatPrice(r.amount)}</span>
                  </div>
                  <p className="truncate pt-1 text-xs text-muted-foreground">
                    {r.paidOn.split("-").reverse().join("/")}
                    {r.email && ` · ${r.email}`}
                    {r.note && ` · ${r.note}`}
                  </p>
                </div>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Eliminar registro"
                  onClick={async () => {
                    await remove({ id: r._id, adminPassword });
                    toast.success("Registro eliminado");
                  }}
                >
                  <Trash2 className="size-4 text-destructive" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
