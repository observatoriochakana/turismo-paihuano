import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Check, FolderTree, Languages, MapPin, RotateCw, Search } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { useCatalog } from "@/hooks/use-catalog.ts";
import { useCatalogOptions } from "@/hooks/use-catalog-options.ts";
import { useRequiredAdminPassword } from "@/lib/admin-session.ts";
import { cn } from "@/lib/utils.ts";
import { useAdminAction } from "../_lib/admin-action.ts";

type Seo = FunctionReturnType<typeof api.seo.get>;
type LangText = Seo["title"];
type TitleKind = "category" | "locality";

// Google's usual cut-off points; longer text still saves but gets truncated in results.
const IDEAL = { title: 60, description: 160 } as const;

function Counter({ value, ideal }: { value: string; ideal: number }) {
  const over = value.length > ideal;
  return (
    <span className={cn("text-xs tabular-nums", over ? "text-destructive" : "text-muted-foreground")}>
      {value.length}/{ideal}
      {over && " · Google lo recortará"}
    </span>
  );
}

function GooglePreview({ lang, title, description }: { lang: string; title: string; description: string }) {
  return (
    <div className="min-w-0 space-y-0.5 rounded-xl border bg-background p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{lang}</p>
      <p className="line-clamp-1 font-medium text-[#1a0dab] dark:text-[#8ab4f8]">{title || "—"}</p>
      <p className="line-clamp-2 text-xs text-muted-foreground">{description || "—"}</p>
    </div>
  );
}

// Live state of the automatic English/French translation.
function TranslationNote({ status, onRetry }: { status: Seo["translation"]; onRetry: () => Promise<unknown> }) {
  const { pending, run } = useAdminAction();
  if (status === "pending")
    return (
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Spinner className="size-3" /> Traduciendo al inglés y francés…
      </span>
    );
  if (status === "failed")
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
  if (status === "done")
    return (
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Languages className="size-3.5" /> Traducido automáticamente
      </span>
    );
  return null;
}

function GlobalForm({ seo }: { seo: Seo }) {
  const [title, setTitle] = useState(seo.title.es);
  const [description, setDescription] = useState(seo.description.es);
  const [keywords, setKeywords] = useState(seo.keywords.es);
  const save = useMutation(api.seo.save);
  const adminPassword = useRequiredAdminPassword();
  const { pending, run } = useAdminAction();
  const dirty = title !== seo.title.es || description !== seo.description.es || keywords !== seo.keywords.es;
  const chips = keywords.split(",").map((k) => k.trim()).filter(Boolean);
  const send = () => save({ adminPassword, title, description, keywords });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await run(send, "Guardado. Traduciendo al inglés y francés…");
  };

  const translated = (t: LangText, lang: "en" | "fr") => t[lang] || t.es;

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="seo-title">Meta Title (español)</Label>
          <Counter value={title} ideal={IDEAL.title} />
        </div>
        <Input
          id="seo-title"
          placeholder="Ruta Local Paihuano | Guía turística del Valle de Elqui"
          value={title}
          maxLength={120}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="seo-description">Meta Description (español)</Label>
          <Counter value={description} ideal={IDEAL.description} />
        </div>
        <Textarea
          id="seo-description"
          rows={3}
          placeholder="Describe en una o dos frases qué encontrará el turista en la guía."
          value={description}
          maxLength={320}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="seo-keywords">Keywords (español, separadas por comas)</Label>
        <Input
          id="seo-keywords"
          placeholder="valle de elqui, paihuano, pisco elqui, turismo astronómico, cabañas"
          value={keywords}
          maxLength={500}
          onChange={(e) => setKeywords(e.target.value)}
        />
        {chips.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {chips.map((k, i) => (
              <span key={`${k}-${i}`} className="rounded-full bg-accent px-2.5 py-0.5 text-xs text-accent-foreground">
                {k}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-2">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <Search className="size-4 text-primary" /> Vista previa en Google
        </p>
        <div className="grid gap-2 md:grid-cols-3">
          <GooglePreview lang="Español" title={seo.title.es} description={seo.description.es} />
          <GooglePreview lang="English" title={translated(seo.title, "en")} description={translated(seo.description, "en")} />
          <GooglePreview lang="Français" title={translated(seo.title, "fr")} description={translated(seo.description, "fr")} />
        </div>
        {(seo.keywords.en || seo.keywords.fr) && (
          <div className="space-y-0.5 text-xs text-muted-foreground">
            {seo.keywords.en && <p className="break-words">EN: {seo.keywords.en}</p>}
            {seo.keywords.fr && <p className="break-words">FR: {seo.keywords.fr}</p>}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <TranslationNote status={seo.translation} onRetry={send} />
        <Button type="submit" disabled={pending || !dirty} className="ml-auto cursor-pointer">
          {pending && <Spinner />} Guardar cambios
        </Button>
      </div>
    </form>
  );
}

function TitleRow({ kind, itemKey, label, entry }: { kind: TitleKind; itemKey: string; label: string; entry?: LangText }) {
  const [value, setValue] = useState(entry?.es ?? "");
  const save = useMutation(api.seo.saveTitle);
  const adminPassword = useRequiredAdminPassword();
  const { pending, run } = useAdminAction();
  const dirty = value.trim() !== (entry?.es ?? "");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dirty) return;
    await run(() => save({ adminPassword, kind, key: itemKey, title: value }), value.trim() ? "Título guardado" : "Título quitado");
  };

  return (
    <li className="space-y-1 py-2">
      <form onSubmit={submit} className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
        <span className="w-40 shrink-0 truncate text-sm font-medium">{label}</span>
        <div className="flex min-w-0 flex-1 gap-1.5">
          <Input
            className="h-8 text-sm"
            placeholder={`Ej: ${label} en el Valle de Elqui | Ruta Local`}
            value={value}
            maxLength={120}
            aria-label={`Meta Title de ${label}`}
            onChange={(e) => setValue(e.target.value)}
          />
          <Button type="submit" size="icon-sm" disabled={pending || !dirty} aria-label="Guardar título" className="cursor-pointer">
            {pending ? <Spinner /> : <Check className="size-4" />}
          </Button>
        </div>
      </form>
      {entry && !dirty && (
        <p className="truncate text-xs text-muted-foreground sm:pl-[10.375rem]">
          {entry.en && entry.fr ? `EN ${entry.en} · FR ${entry.fr}` : "Traduciendo…"}
        </p>
      )}
    </li>
  );
}

function TitleList({
  kind,
  title,
  icon: Icon,
  items,
  seo,
}: {
  kind: TitleKind;
  title: string;
  icon: typeof MapPin;
  items: { key: string; label: string }[];
  seo: Seo;
}) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <h3 className="flex items-center gap-2 font-serif text-lg font-semibold">
        <Icon className="size-5 text-primary" /> {title}
      </h3>
      <ul className="divide-y">
        {items.map((item) => {
          const entry = seo.titles.find((t) => t.kind === kind && t.key === item.key)?.title;
          // Remount when the stored title changes so the input shows the saved value
          return <TitleRow key={`${item.key}-${entry?.es ?? ""}`} kind={kind} itemKey={item.key} label={item.label} entry={entry} />;
        })}
      </ul>
    </div>
  );
}

export default function SeoManager() {
  const seo = useQuery(api.seo.get);
  const catalog = useCatalog();
  const { localities } = useCatalogOptions();

  return (
    <div className="space-y-4">
      <section className="space-y-4 rounded-2xl border bg-card p-5">
        <div>
          <h2 className="font-serif text-2xl font-semibold">Optimización SEO</h2>
          <p className="text-sm text-muted-foreground">
            Escribe en español: el título, la descripción y las palabras clave se traducen solos al inglés y al francés.
            Cada visitante ve la versión de su idioma.
          </p>
        </div>
        {seo === undefined ? (
          <div className="space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : (
          // Remount when the stored Spanish text changes so the form baseline matches it
          <GlobalForm key={`${seo.title.es}|${seo.description.es}|${seo.keywords.es}`} seo={seo} />
        )}
      </section>

      <div>
        <h3 className="font-serif text-xl font-semibold">Títulos por categoría y localidad</h3>
        <p className="text-sm text-muted-foreground">
          Opcional. Se muestran en la pestaña del navegador al ver esa categoría o al filtrar por esa localidad. Déjalo
          vacío para usar el título general. Se traducen solos.
        </p>
      </div>
      {seo === undefined ? (
        <Skeleton className="h-40 w-full rounded-2xl" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <TitleList
            kind="category"
            title="Categorías"
            icon={FolderTree}
            items={catalog.map((c) => ({ key: c.slug, label: c.label }))}
            seo={seo}
          />
          <TitleList
            kind="locality"
            title="Localidades"
            icon={MapPin}
            items={localities.map((l) => ({ key: l, label: l }))}
            seo={seo}
          />
        </div>
      )}
    </div>
  );
}
