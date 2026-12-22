import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { toast } from "sonner";
import { MailCheck, Trash2 } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog.tsx";
import { useRequiredAdminPassword } from "@/lib/admin-session.ts";

function ReleasedList() {
  const adminPassword = useRequiredAdminPassword();
  const emails = useQuery(api.entrepreneurs.listEmails, { adminPassword });
  const remove = useMutation(api.entrepreneurs.removeEmail);

  if (emails === undefined) return <Skeleton className="h-16 w-full" />;
  if (emails.length === 0) {
    return <p className="text-sm text-muted-foreground">Aún no has liberado ningún correo.</p>;
  }
  return (
    <ul className="max-h-60 divide-y overflow-y-auto rounded-xl border">
      {emails.map((e) => (
        <li key={e._id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
          <span className="min-w-0 truncate">{e.email}</span>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Quitar ${e.email}`}
            onClick={async () => {
              await remove({ id: e._id, adminPassword });
              toast.success("Correo quitado");
            }}
          >
            <Trash2 className="size-4 text-destructive" />
          </Button>
        </li>
      ))}
    </ul>
  );
}

// Lets the admin release one email at a time for entrepreneur access.
export default function ReleaseEmailDialog() {
  const adminPassword = useRequiredAdminPassword();
  const add = useMutation(api.entrepreneurs.addEmail);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return toast.error("Ingresa un correo válido");
    setSaving(true);
    try {
      await add({ email, adminPassword });
      toast.success("Correo liberado");
      setEmail("");
    } catch (error) {
      toast.error(error instanceof ConvexError ? (error.data as { message: string }).message : "No se pudo liberar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <MailCheck className="size-4" /> Liberar correo
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">Liberar correo</DialogTitle>
          <DialogDescription>
            El emprendedor que ingrese con este correo en la pestaña "Emprendedor" tendrá acceso completo a la guía,
            sin permisos de administrador.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-2">
          <Label htmlFor="release-email">Correo electrónico</Label>
          <div className="flex gap-2">
            <Input
              id="release-email"
              type="email"
              placeholder="emprendedor@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" disabled={saving}>
              {saving && <Spinner />} Liberar
            </Button>
          </div>
        </form>
        <div className="space-y-2 pt-2">
          <p className="text-sm font-medium">Correos liberados</p>
          <ReleasedList />
        </div>
      </DialogContent>
    </Dialog>
  );
}
