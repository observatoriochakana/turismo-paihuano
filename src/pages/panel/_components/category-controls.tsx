import { useState } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog.tsx";
import { cn } from "@/lib/utils.ts";
import { useAdminAction } from "../_lib/admin-action.ts";

// Single text field + button, used for new categories and quick subcategory adds.
export function AddNameForm({
  placeholder,
  buttonLabel,
  success,
  onAdd,
  className,
}: {
  placeholder: string;
  buttonLabel: string;
  success: string;
  onAdd: (name: string) => Promise<unknown>;
  className?: string;
}) {
  const [name, setName] = useState("");
  const { pending, run } = useAdminAction();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (await run(() => onAdd(name), success)) setName("");
  };

  return (
    <form onSubmit={submit} className={cn("flex gap-2", className)}>
      <Input placeholder={placeholder} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
      <Button type="submit" disabled={pending || !name.trim()} className="shrink-0">
        {pending ? <Spinner /> : <Plus className="size-4" />}
        <span className="hidden sm:inline">{buttonLabel}</span>
      </Button>
    </form>
  );
}

// Shows a name with a pencil; turns into an input to rename in place.
export function EditableName({
  value,
  success,
  onSave,
  className,
}: {
  value: string;
  success: string;
  onSave: (name: string) => Promise<unknown>;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const { pending, run } = useAdminAction();

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.trim() === value) return setEditing(false);
    if (await run(() => onSave(draft), success)) setEditing(false);
  };

  if (!editing) {
    return (
      <div className={cn("flex min-w-0 flex-1 items-center gap-1", className)}>
        <span className="truncate">{value}</span>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label={`Editar ${value}`}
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

  return (
    <form onSubmit={save} className="flex min-w-0 flex-1 items-center gap-1">
      <Input
        autoFocus
        value={draft}
        maxLength={60}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
        className="h-8"
      />
      <Button type="submit" size="icon-sm" disabled={pending || !draft.trim()} aria-label="Guardar">
        {pending ? <Spinner /> : <Check className="size-4" />}
      </Button>
      <Button type="button" size="icon-sm" variant="ghost" aria-label="Cancelar" onClick={() => setEditing(false)}>
        <X className="size-4" />
      </Button>
    </form>
  );
}

// Delete with confirmation. When items are linked the action is blocked and the
// dialog explains why (the server enforces the same rule).
export function DeleteWithConfirm({
  name,
  linkedCount,
  extraWarning,
  success,
  onDelete,
}: {
  name: string;
  linkedCount: number;
  extraWarning?: string;
  success: string;
  onDelete: () => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const { pending, run } = useAdminAction();
  const blocked = linkedCount > 0;

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label={`Eliminar ${name}`}>
          <Trash2 className="size-4 text-destructive" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{blocked ? `No se puede eliminar "${name}"` : `¿Eliminar "${name}"?`}</AlertDialogTitle>
          <AlertDialogDescription>
            {blocked
              ? `Tiene ${linkedCount} ${linkedCount === 1 ? "emprendimiento asignado" : "emprendimientos asignados"}. Cámbialos de categoría o subcategoría y vuelve a intentarlo.`
              : `Esta acción no se puede deshacer.${extraWarning ? ` ${extraWarning}` : ""}`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{blocked ? "Entendido" : "Cancelar"}</AlertDialogCancel>
          {!blocked && (
            <Button
              variant="destructive"
              disabled={pending}
              onClick={async () => {
                if (await run(onDelete, success, "No se pudo eliminar")) setOpen(false);
              }}
            >
              {pending && <Spinner />} Eliminar
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
