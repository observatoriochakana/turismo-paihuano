import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { ArrowDown, ArrowUp, CircleHelp, Languages, Pencil, Plus, RotateCw } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty.tsx";
import { useRequiredAdminPassword } from "@/lib/admin-session.ts";
import { DeleteWithConfirm } from "./category-controls.tsx";
import { useAdminAction } from "../_lib/admin-action.ts";

type AdminFaq = {
  _id: Id<"faqs">;
  questionEs: string;
  answerEs: string;
  translation: "pending" | "done" | "failed";
};

function FaqForm({
  initial,
  submitLabel,
  success,
  onSubmit,
  onCancel,
}: {
  initial?: { question: string; answer: string };
  submitLabel: string;
  success: string;
  onSubmit: (question: string, answer: string) => Promise<unknown>;
  onCancel?: () => void;
}) {
  const [question, setQuestion] = useState(initial?.question ?? "");
  const [answer, setAnswer] = useState(initial?.answer ?? "");
  const { pending, run } = useAdminAction();
  const ready = question.trim() && answer.trim();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    if (await run(() => onSubmit(question, answer), success)) {
      if (onCancel) onCancel();
      else {
        setQuestion("");
        setAnswer("");
      }
    }
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      <Input
        placeholder="¿Cómo llego a Pisco Elqui desde La Serena?"
        value={question}
        maxLength={300}
        onChange={(e) => setQuestion(e.target.value)}
      />
      <Textarea
        placeholder="Respuesta. Puedes usar **negrita**, listas con - y enlaces [texto](https://...)"
        value={answer}
        maxLength={5000}
        rows={4}
        onChange={(e) => setAnswer(e.target.value)}
      />
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
        )}
        <Button type="submit" disabled={pending || !ready}>
          {pending ? <Spinner /> : <Plus className="size-4" />} {submitLabel}
        </Button>
      </div>
    </form>
  );
}

function TranslationBadge({ faq }: { faq: AdminFaq }) {
  const adminPassword = useRequiredAdminPassword();
  const retry = useMutation(api.faqs.retryTranslation);
  const { pending, run } = useAdminAction();

  if (faq.translation === "done") {
    return (
      <Badge variant="secondary" className="gap-1">
        <Languages className="size-3" /> EN · FR
      </Badge>
    );
  }
  if (faq.translation === "pending") {
    return (
      <Badge variant="secondary" className="gap-1">
        <Spinner className="size-3" /> Traduciendo
      </Badge>
    );
  }
  return (
    <Button
      size="sm"
      variant="ghost"
      className="h-6 gap-1 px-2 text-xs text-destructive"
      disabled={pending}
      onClick={() => run(() => retry({ adminPassword, id: faq._id }), "Traducción reintentada")}
    >
      {pending ? <Spinner className="size-3" /> : <RotateCw className="size-3" />} Traducción falló, reintentar
    </Button>
  );
}

function FaqRow({ faq, isFirst, isLast }: { faq: AdminFaq; isFirst: boolean; isLast: boolean }) {
  const adminPassword = useRequiredAdminPassword();
  const update = useMutation(api.faqs.update);
  const remove = useMutation(api.faqs.remove);
  const move = useMutation(api.faqs.move);
  const { pending: moving, run } = useAdminAction();
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <li className="rounded-2xl border bg-card p-3">
        <FaqForm
          initial={{ question: faq.questionEs, answer: faq.answerEs }}
          submitLabel="Guardar"
          success="Pregunta guardada correctamente"
          onSubmit={(question, answer) => update({ adminPassword, id: faq._id, question, answer })}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  }

  const shift = (direction: "up" | "down") => run(() => move({ adminPassword, id: faq._id, direction }), "Orden actualizado");

  return (
    <li className="flex gap-2 rounded-2xl border bg-card p-3">
      <div className="flex flex-col">
        <Button size="icon-sm" variant="ghost" aria-label="Subir" disabled={isFirst || moving} onClick={() => shift("up")}>
          <ArrowUp className="size-4" />
        </Button>
        <Button size="icon-sm" variant="ghost" aria-label="Bajar" disabled={isLast || moving} onClick={() => shift("down")}>
          <ArrowDown className="size-4" />
        </Button>
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-medium break-words">{faq.questionEs}</p>
        <p className="line-clamp-2 text-sm text-muted-foreground break-words">{faq.answerEs}</p>
        <TranslationBadge faq={faq} />
      </div>
      <div className="flex shrink-0 items-start">
        <Button size="icon-sm" variant="ghost" aria-label="Editar" onClick={() => setEditing(true)}>
          <Pencil className="size-4" />
        </Button>
        <DeleteWithConfirm
          name={faq.questionEs.length > 40 ? `${faq.questionEs.slice(0, 40)}…` : faq.questionEs}
          linkedCount={0}
          success="Pregunta eliminada"
          onDelete={() => remove({ adminPassword, id: faq._id })}
        />
      </div>
    </li>
  );
}

export default function FaqManager() {
  const adminPassword = useRequiredAdminPassword();
  const faqs = useQuery(api.faqs.listForAdmin, { adminPassword });
  const create = useMutation(api.faqs.create);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-serif text-2xl font-semibold">Preguntas frecuentes</h2>
        <p className="text-sm text-muted-foreground">
          Escribe en español. Cada pregunta se traduce sola al inglés y al francés al guardarla.
        </p>
      </div>

      <div className="rounded-2xl border bg-card p-4">
        <p className="pb-2 text-sm font-medium">Nueva pregunta</p>
        <FaqForm
          submitLabel="Agregar"
          success="Pregunta guardada correctamente"
          onSubmit={(question, answer) => create({ adminPassword, question, answer })}
        />
      </div>

      {faqs === undefined ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
      ) : faqs.length === 0 ? (
        <Empty className="rounded-2xl border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CircleHelp />
            </EmptyMedia>
            <EmptyTitle>Aún no hay preguntas</EmptyTitle>
            <EmptyDescription>Agrega la primera; aparecerá en el pie de página para los turistas.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="space-y-3">
          {faqs.map((faq, i) => (
            <FaqRow key={faq._id} faq={faq} isFirst={i === 0} isLast={i === faqs.length - 1} />
          ))}
        </ul>
      )}
    </div>
  );
}
