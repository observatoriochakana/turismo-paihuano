import { useState } from "react";
import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { format } from "date-fns";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api.js";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog.tsx";
import { useRequiredAdminPassword } from "@/lib/admin-session.ts";
import { KIND_LABELS, type PaymentKind } from "../_lib/payment-kinds.ts";

const today = () => format(new Date(), "yyyy-MM-dd");

export default function PaymentDialog() {
  const adminPassword = useRequiredAdminPassword();
  const add = useMutation(api.payments.add);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<PaymentKind>("donation");
  const [amount, setAmount] = useState("");
  const [email, setEmail] = useState("");
  const [paidOn, setPaidOn] = useState(today);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setAmount("");
    setEmail("");
    setNote("");
    setPaidOn(today());
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (!value || value <= 0) return toast.error("Ingresa un monto mayor a cero");
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return toast.error("Correo inválido");
    setSaving(true);
    try {
      await add({ kind, amount: value, email, paidOn, note, adminPassword });
      toast.success(`${KIND_LABELS[kind]} registrada`);
      reset();
      setOpen(false);
    } catch (error) {
      toast.error(error instanceof ConvexError ? (error.data as { message: string }).message : "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" /> Registrar ingreso
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-serif">Registrar ingreso recibido</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select value={kind} onValueChange={(v) => setKind(v as PaymentKind)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="donation">Donación</SelectItem>
                  <SelectItem value="subscription">Suscripción</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pay-amount">Monto (CLP)</Label>
              <Input
                id="pay-amount"
                type="number"
                min={1}
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={kind === "subscription" ? "2000" : "5000"}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="pay-email">Correo del pagador (opcional)</Label>
            <Input id="pay-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="maria@gmail.com" />
            {kind === "subscription" && (
              <p className="text-xs text-muted-foreground">
                Si ingresas el correo, quedará liberado para desbloquear la guía (pestaña Guía).
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="pay-date">Fecha</Label>
              <Input id="pay-date" type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pay-note">Nota (opcional)</Label>
              <Input id="pay-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="N° operación" />
            </div>
          </div>
          <Button type="submit" className="w-full" disabled={saving}>
            {saving && <Spinner />} Guardar
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
