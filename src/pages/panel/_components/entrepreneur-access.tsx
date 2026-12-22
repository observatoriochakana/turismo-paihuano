import { useState } from "react";
import { useConvex } from "convex/react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, LogOut, Mail, MailX, Store } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import { setEntrepreneurEmail, useEntrepreneurAccess, useEntrepreneurEmail } from "@/lib/access.ts";

const schema = z.object({
  email: z.string().trim().min(1, "Ingresa tu correo").email("Correo inválido"),
});
type Values = z.infer<typeof schema>;

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-sm space-y-5 rounded-2xl border bg-card p-6 text-center shadow-sm">
      <div className="mx-auto grid size-12 place-items-center rounded-full bg-primary/15 text-primary">
        <Store className="size-6" />
      </div>
      {children}
    </div>
  );
}

function EmailForm() {
  const convex = useConvex();
  const [denied, setDenied] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "" } });

  const onSubmit = async ({ email }: Values) => {
    setDenied(null);
    setFailed(false);
    try {
      const result = await convex.query(api.entrepreneurs.checkEmail, { email });
      if (result.granted) setEntrepreneurEmail(result.email);
      else setDenied(result.email);
    } catch {
      setFailed(true);
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="font-serif text-2xl font-semibold">Acceso de emprendedor</h1>
        <p className="text-sm text-muted-foreground">
          Ingresa el correo que el administrador liberó para acceder a toda la guía.
        </p>
      </div>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3 text-left">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Correo electrónico</FormLabel>
                <FormControl>
                  <Input type="email" inputMode="email" autoComplete="email" placeholder="ejemplo@gmail.com" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? <Spinner /> : <Mail />} Ingresar
          </Button>
        </form>
      </Form>
      {denied && (
        <div className="space-y-1 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm">
          <p className="flex items-center justify-center gap-1.5 font-semibold text-destructive">
            <MailX className="size-4 shrink-0" /> Correo no autorizado
          </p>
          <p className="break-all text-muted-foreground">
            {denied} aún no fue liberado. Pide al administrador que lo agregue.
          </p>
        </div>
      )}
      {failed && (
        <p className="text-sm text-destructive">No pudimos verificar el correo. Revisa tu conexión e inténtalo de nuevo.</p>
      )}
    </div>
  );
}

function Granted({ email }: { email: string }) {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="font-serif text-2xl font-semibold">¡Bienvenido, emprendedor!</h1>
        <p className="flex items-center justify-center gap-1.5 break-all text-sm text-muted-foreground">
          <CheckCircle2 className="size-4 shrink-0 text-primary" /> {email}
        </p>
      </div>
      <p className="text-sm">Tienes acceso completo a la guía: todas las categorías y filtros, sin pagar.</p>
      <Button asChild className="w-full">
        <Link to="/">Explorar la guía</Link>
      </Button>
      <Button variant="ghost" className="w-full" onClick={() => setEntrepreneurEmail(null)}>
        <LogOut /> Salir
      </Button>
    </div>
  );
}

// Entrepreneurs type their email; access depends only on the admin's whitelist.
// This grants browsing only: admin tools still require the admin password.
export default function EntrepreneurAccess() {
  const savedEmail = useEntrepreneurEmail();
  const access = useEntrepreneurAccess();

  if (savedEmail && access === undefined) {
    return (
      <Shell>
        <Skeleton className="h-24 w-full" />
      </Shell>
    );
  }
  // A saved email the admin later removed falls back to the form.
  return <Shell>{access?.granted ? <Granted email={access.email} /> : <EmailForm />}</Shell>;
}
