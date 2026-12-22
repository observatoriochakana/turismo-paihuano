import { useState } from "react";
import { useMutation } from "convex/react";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { setAdminPassword } from "@/lib/admin-session.ts";

export default function AdminLogin() {
  const verify = useMutation(api.businesses.verifyAdmin);
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return setError("Ingresa la contraseña");
    setChecking(true);
    setError(null);
    try {
      const ok = await verify({ adminPassword: password });
      if (ok) setAdminPassword(password);
      else setError("Contraseña incorrecta");
    } catch {
      setError("No se pudo verificar. Intenta de nuevo.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-sm space-y-5 rounded-2xl border bg-card p-6 shadow-sm">
      <div className="space-y-2 text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-primary/15 text-primary">
          <ShieldCheck className="size-6" />
        </div>
        <h1 className="font-serif text-2xl font-semibold">Acceso de administrador</h1>
        <p className="text-sm text-muted-foreground">Ingresa la contraseña para gestionar la guía.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="admin-password">Contraseña</Label>
        <div className="relative">
          <Input
            id="admin-password"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="pr-11"
            aria-invalid={error ? true : undefined}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground hover:text-foreground cursor-pointer"
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
      <Button type="submit" className="w-full" disabled={checking}>
        {checking && <Spinner />} Ingresar al panel
      </Button>
    </form>
  );
}
