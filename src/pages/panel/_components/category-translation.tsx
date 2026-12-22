import { useState } from "react";
import { Check, Languages, Pencil, RotateCw, X } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { cn } from "@/lib/utils.ts";
import { useAdminAction } from "../_lib/admin-action.ts";

type Status = "pending" | "done" | "failed" | null;

// Small line under a name: what tourists see in English and French, or the
// state of the automatic translation. The admin never edits these by hand.
export function TranslationStatus({
  status,
  en,
  fr,
  onRetry,
  className,
}: {
  status: Status;
  en?: string;
  fr?: string;
  onRetry: () => Promise<unknown>;
  className?: string;
}) {
  const { pending, run } = useAdminAction();

  if (status === "pending") {
    return (
      <span className={cn("flex items-center gap-1 text-xs text-muted-foreground", className)}>
        <Spinner className="size-3" /> Traduciendo…
      </span>
    );
  }
  if (status === "failed" || (status !== null && (!en || !fr))) {
    return (
      <Button
        size="sm"
        variant="ghost"
        className={cn("h-6 gap-1 px-2 text-xs text-destructive", className)}
        disabled={pending}
        onClick={() => run(onRetry, "Traducción reintentada")}
      >
        {pending ? <Spinner className="size-3" /> : <RotateCw className="size-3" />} Traducción falló, reintentar
      </Button>
    );
  }
  if (!en || !fr) return null;
  return (
    <span className={cn("flex min-w-0 items-center gap-1 text-xs text-muted-foreground", className)}>
      <Languages className="size-3 shrink-0" />
      <span className="truncate">
        EN {en} · FR {fr}
      </span>
    </span>
  );
}

// Optional Spanish description shown under the category title for tourists.
export function DescriptionEditor({
  value,
  onSave,
}: {
  value: string;
  onSave: (description: string) => Promise<unknown>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const { pending, run } = useAdminAction();

  if (!editing) {
    return (
      <div className="flex items-start gap-1 text-sm">
        <p className={cn("min-w-0 flex-1 break-words", value ? "text-muted-foreground" : "italic text-muted-foreground/70")}>
          {value || "Sin descripción"}
        </p>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Editar descripción"
          onClick={() => {
            setDraft(value);
            setEditing(true);
          }}
        >
          <Pencil className="size-3.5" />
        </Button>
      </div>
    );
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.trim() === value) return setEditing(false);
    if (await run(() => onSave(draft), "Descripción guardada correctamente")) setEditing(false);
  };

  return (
    <form onSubmit={save} className="space-y-2">
      <Textarea
        autoFocus
        rows={2}
        maxLength={400}
        value={draft}
        placeholder="Ej: Cabañas, hostales y campings para descansar bajo el cielo del Elqui."
        onChange={(e) => setDraft(e.target.value)}
      />
      <div className="flex justify-end gap-1">
        <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
          <X className="size-4" /> Cancelar
        </Button>
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? <Spinner /> : <Check className="size-4" />} Guardar
        </Button>
      </div>
    </form>
  );
}
