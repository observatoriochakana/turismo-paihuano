import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Languages, RotateCw } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { useRequiredAdminPassword } from "@/lib/admin-session.ts";
import esCommon from "@/locales/es/common.json";
import { useAdminAction } from "../_lib/admin-action.ts";

type HomeTexts = FunctionReturnType<typeof api.homeTexts.get>;

// Same caps as the backend (convex/homeTexts.ts).
const LIMITS = { title: 160, subtitle: 600 } as const;

function TranslationStatus({ texts, onRetry }: { texts: HomeTexts; onRetry: () => Promise<unknown> }) {
  const { pending, run } = useAdminAction();
  if (texts.translation === "pending")
    return (
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Spinner className="size-3" /> Traduciendo al inglés y francés…
      </span>
    );
  if (texts.translation === "failed")
    return (
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-7 gap-1 px-2 text-xs text-destructive"
        disabled={pending}
        onClick={() => run(onRetry, "Traducción reintentada")}
      >
        {pending ? <Spinner className="size-3" /> : <RotateCw className="size-3" />} Traducción falló, reintentar
      </Button>
    );
  if (texts.translation === "done" && (texts.title.es || texts.subtitle.es))
    return (
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Languages className="size-3.5" /> Traducido automáticamente
      </span>
    );
  return null;
}

function HomeTextForm({ texts }: { texts: HomeTexts }) {
  const [title, setTitle] = useState(texts.title.es);
  const [subtitle, setSubtitle] = useState(texts.subtitle.es);
  const save = useMutation(api.homeTexts.save);
  const adminPassword = useRequiredAdminPassword();
  const { pending, run } = useAdminAction();
  const dirty = title.trim() !== texts.title.es || subtitle.trim() !== texts.subtitle.es;
  const send = () => save({ adminPassword, title, subtitle });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await run(send, "Guardado. Traduciendo al inglés y francés…");
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="home-title">Título principal (español)</Label>
          <span className="text-xs tabular-nums text-muted-foreground">
            {title.length}/{LIMITS.title}
          </span>
        </div>
        <Input
          id="home-title"
          placeholder={esCommon["home.title"]}
          value={title}
          maxLength={LIMITS.title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="home-subtitle">Texto bajo el título (español)</Label>
          <span className="text-xs tabular-nums text-muted-foreground">
            {subtitle.length}/{LIMITS.subtitle}
          </span>
        </div>
        <Textarea
          id="home-subtitle"
          rows={4}
          placeholder={esCommon["home.subtitle"]}
          value={subtitle}
          maxLength={LIMITS.subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
        />
      </div>
      {(texts.title.en || texts.subtitle.en) && !dirty && (
        <div className="space-y-1 rounded-xl border bg-background p-3 text-xs text-muted-foreground">
          {texts.title.en && <p className="break-words"><span className="font-semibold">EN:</span> {texts.title.en}</p>}
          {texts.subtitle.en && <p className="break-words">{texts.subtitle.en}</p>}
          {texts.title.fr && <p className="break-words pt-1"><span className="font-semibold">FR:</span> {texts.title.fr}</p>}
          {texts.subtitle.fr && <p className="break-words">{texts.subtitle.fr}</p>}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <TranslationStatus texts={texts} onRetry={send} />
        <Button type="submit" disabled={pending || !dirty} className="ml-auto cursor-pointer">
          {pending && <Spinner />} Guardar cambios
        </Button>
      </div>
    </form>
  );
}

export default function HomeTextManager() {
  const texts = useQuery(api.homeTexts.get);
  return (
    <section className="space-y-4 rounded-2xl border bg-card p-5">
      <div>
        <h2 className="font-serif text-2xl font-semibold">Texto de portada</h2>
        <p className="text-sm text-muted-foreground">
          El título y el texto grande de la pantalla principal. Escribe en español: se traducen solos al inglés y al
          francés. Deja un campo vacío para usar el texto original.
        </p>
      </div>
      {texts === undefined ? (
        <div className="space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : (
        // Remount when the stored Spanish text changes so the form baseline matches it
        <HomeTextForm key={`${texts.title.es}|${texts.subtitle.es}`} texts={texts} />
      )}
    </section>
  );
}
