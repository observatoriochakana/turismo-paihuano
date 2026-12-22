import { useState } from "react";
import { useMutation, usePaginatedQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { format } from "date-fns";
import { MailCheck, Plus, Smartphone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import type { Doc } from "@/convex/_generated/dataModel.d.ts";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty.tsx";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog.tsx";
import { formatPrice } from "@/lib/contact-links.ts";
import { useRequiredAdminPassword } from "@/lib/admin-session.ts";

const MAX_DEVICES = 3;
const PAGE_SIZE = 50;
const DEFAULT_AMOUNT = "2000";

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ConvexError && typeof error.data?.message === "string" ? error.data.message : fallback;
}

function AddSubscriberForm() {
  const adminPassword = useRequiredAdminPassword();
  const add = useMutation(api.subscribers.addForAdmin);
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState(DEFAULT_AMOUNT);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return toast.error("Ingresa un correo válido");
    const value = amount.trim() === "" ? 0 : Number(amount);
    if (!Number.isFinite(value) || value < 0) return toast.error("Monto inválido");
    setSaving(true);
    try {
      await add({ email, amount: value, paidOn: format(new Date(), "yyyy-MM-dd"), adminPassword });
      toast.success(value > 0 ? "Correo liberado y registrado en Finanzas" : "Correo liberado");
      setEmail("");
      setAmount(DEFAULT_AMOUNT);
    } catch (error) {
      toast.error(errorMessage(error, "No se pudo agregar"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border bg-card p-4">
      <p className="text-sm font-medium">Agregar correo con pago</p>
      <div className="grid gap-3 sm:grid-cols-[1fr_9rem_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="sub-email">Correo</Label>
          <Input
            id="sub-email"
            type="email"
            placeholder="turista@gmail.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="sub-amount">Monto (CLP)</Label>
          <Input
            id="sub-amount"
            type="number"
            min={0}
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={saving}>
          {saving ? <Spinner /> : <Plus className="size-4" />} Agregar
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Con monto mayor a 0 se registra también en Finanzas. Usa 0 para liberar sin cobro.
      </p>
    </form>
  );
}

function RemoveButton({ subscriber }: { subscriber: Doc<"subscribers"> }) {
  const adminPassword = useRequiredAdminPassword();
  const remove = useMutation(api.subscribers.removeForAdmin);
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label={`Eliminar ${subscriber.email}`}>
          <Trash2 className="size-4 text-destructive" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Eliminar {subscriber.email}?</AlertDialogTitle>
          <AlertDialogDescription>
            Ya no podrá desbloquear la guía con este correo en nuevos dispositivos. Los registros en Finanzas se
            mantienen.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={async () => {
              try {
                await remove({ id: subscriber._id, adminPassword });
                toast.success("Correo eliminado");
              } catch (error) {
                toast.error(errorMessage(error, "No se pudo eliminar"));
              }
            }}
          >
            Eliminar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// Live list of emails that unlock the full guide (Mercado Pago or added by the admin).
export default function SubscribersList() {
  const adminPassword = useRequiredAdminPassword();
  const { results, status, loadMore } = usePaginatedQuery(
    api.subscribers.listForAdmin,
    { adminPassword },
    { initialNumItems: PAGE_SIZE },
  );

  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-serif text-2xl font-semibold">Panel de la Guía</h2>
        <p className="text-sm text-muted-foreground">
          Correos liberados por pago. Se actualiza en vivo con cada compra.
        </p>
      </div>

      <AddSubscriberForm />

      {status === "LoadingFirstPage" ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-2xl" />
          ))}
        </div>
      ) : status === "Exhausted" && results.length === 0 ? (
        <Empty className="rounded-2xl border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MailCheck />
            </EmptyMedia>
            <EmptyTitle>Aún no hay correos liberados</EmptyTitle>
            <EmptyDescription>Aparecerán aquí cuando alguien pague la guía o cuando agregues uno.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="divide-y rounded-2xl border bg-card">
          {results.map((s) => (
            <li key={s._id} className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{s.email}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {new Date(s.paidAt).toLocaleString("es-CL", { dateStyle: "medium", timeStyle: "short" })} ·{" "}
                  {formatPrice(s.amount)} · {s.mpPaymentId === "manual" ? "Agregado por admin" : "Mercado Pago"}
                </p>
              </div>
              <Badge variant={s.deviceCount >= MAX_DEVICES ? "destructive" : "secondary"} className="shrink-0">
                <Smartphone className="size-3" />
                {s.deviceCount}/{MAX_DEVICES}
              </Badge>
              <RemoveButton subscriber={s} />
            </li>
          ))}
        </ul>
      )}

      {status === "CanLoadMore" && (
        <Button variant="secondary" className="w-full" onClick={() => loadMore(PAGE_SIZE)}>
          Cargar más
        </Button>
      )}
    </div>
  );
}
