import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { ArrowUpDown, ChevronDown, ChevronRight, ChevronUp, FolderTree, Tags } from "lucide-react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api.js";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible.tsx";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty.tsx";
import { useRequiredAdminPassword } from "@/lib/admin-session.ts";
import { CategoryIcon } from "@/lib/category-icons.ts";
import { cn } from "@/lib/utils.ts";
import { useAdminAction } from "../_lib/admin-action.ts";
import { AddNameForm, DeleteWithConfirm, EditableName } from "./category-controls.tsx";
import { DescriptionEditor, TranslationStatus } from "./category-translation.tsx";

type AdminCategory = FunctionReturnType<typeof api.categories.listForAdmin>[number];

// Returns a copy of `ids` with the item at `index` moved one step up or down.
function moveId<T>(ids: T[], index: number, step: -1 | 1): T[] {
  const next = [...ids];
  const target = index + step;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

function ReorderButtons({
  index,
  total,
  label,
  onMove,
}: {
  index: number;
  total: number;
  label: string;
  onMove: (step: -1 | 1) => Promise<unknown>;
}) {
  const { pending, run } = useAdminAction();
  const move = (step: -1 | 1) => run(() => onMove(step), "Orden guardado", "No se pudo cambiar el orden");
  return (
    <div className="flex shrink-0 flex-col">
      <Button
        size="icon-sm"
        variant="ghost"
        className="h-5"
        disabled={pending || index === 0}
        aria-label={`Subir ${label}`}
        onClick={() => move(-1)}
      >
        <ChevronUp className="size-4" />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        className="h-5"
        disabled={pending || index === total - 1}
        aria-label={`Bajar ${label}`}
        onClick={() => move(1)}
      >
        <ChevronDown className="size-4" />
      </Button>
    </div>
  );
}

function useCategoryMutations() {
  const adminPassword = useRequiredAdminPassword();
  const createCategory = useMutation(api.categories.createCategory);
  const renameCategory = useMutation(api.categories.renameCategory);
  const removeCategory = useMutation(api.categories.removeCategory);
  const createSubcategory = useMutation(api.categories.createSubcategory);
  const renameSubcategory = useMutation(api.categories.renameSubcategory);
  const removeSubcategory = useMutation(api.categories.removeSubcategory);
  const reorderCategories = useMutation(api.categories.reorderCategories);
  const reorderSubcategories = useMutation(api.categories.reorderSubcategories);
  const setCategoryDescription = useMutation(api.categories.setCategoryDescription);
  const retryCategoryTranslation = useMutation(api.categories.retryCategoryTranslation);
  const retrySubcategoryTranslation = useMutation(api.categories.retrySubcategoryTranslation);
  return {
    adminPassword,
    setCategoryDescription,
    retryCategoryTranslation,
    retrySubcategoryTranslation,
    createCategory,
    renameCategory,
    removeCategory,
    createSubcategory,
    renameSubcategory,
    removeSubcategory,
    reorderCategories,
    reorderSubcategories,
  };
}

function CategoryItem({
  category,
  index,
  total,
  onMove,
}: {
  category: AdminCategory;
  index: number;
  total: number;
  onMove: (step: -1 | 1) => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const m = useCategoryMutations();
  const { adminPassword } = m;
  const subIds = category.subcategories.map((s) => s._id);

  return (
    <Collapsible open={open} onOpenChange={setOpen} asChild>
      <li className="rounded-2xl border bg-card">
        <div className="flex items-center gap-2 p-3">
          <ReorderButtons index={index} total={total} label={category.label} onMove={onMove} />
          <CollapsibleTrigger asChild>
            <Button size="icon-sm" variant="ghost" aria-label={open ? "Ocultar subcategorías" : "Ver subcategorías"}>
              <ChevronRight className={cn("size-4 transition-transform", open && "rotate-90")} />
            </Button>
          </CollapsibleTrigger>
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
            <CategoryIcon slug={category.slug} className="size-4" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <EditableName
              value={category.label}
              className="font-medium"
              success="Categoría guardada correctamente"
              onSave={(label) => m.renameCategory({ id: category._id, label, adminPassword })}
            />
            <TranslationStatus
              status={category.translation}
              en={category.labelEn}
              fr={category.labelFr}
              onRetry={() => m.retryCategoryTranslation({ id: category._id, adminPassword })}
            />
          </div>
          <Badge variant="secondary" className="hidden shrink-0 lg:inline-flex">
            {category.businessCount} fichas
          </Badge>
          {/* Visible entry point to the subcategory list, where they are reordered. */}
          <CollapsibleTrigger asChild>
            <Button size="sm" variant="secondary" className="shrink-0">
              <ArrowUpDown className="size-4" />
              <span className="hidden sm:inline">Subcategorías</span> ({category.subcategories.length})
            </Button>
          </CollapsibleTrigger>
          <DeleteWithConfirm
            name={category.label}
            linkedCount={category.businessCount}
            extraWarning={
              category.subcategories.length > 0
                ? `También se eliminarán sus ${category.subcategories.length} subcategorías.`
                : undefined
            }
            success="Categoría eliminada"
            onDelete={() => m.removeCategory({ id: category._id, adminPassword })}
          />
        </div>

        <CollapsibleContent className="space-y-2 border-t px-3 pb-3 pt-2 sm:pl-14">
          <div className="space-y-1 rounded-xl bg-muted/40 p-2">
            <p className="text-xs font-medium">Descripción (opcional, en español)</p>
            <DescriptionEditor
              value={category.description}
              onSave={(description) => m.setCategoryDescription({ id: category._id, description, adminPassword })}
            />
          </div>
          {category.subcategories.length === 0 ? (
            <p className="py-1 text-sm text-muted-foreground">Sin subcategorías todavía.</p>
          ) : (
            <ul className="divide-y">
              {subIds.length > 1 && (
                <li className="pb-1.5 text-xs text-muted-foreground">
                  Usa las flechas para cambiar el orden en que aparecen en la guía.
                </li>
              )}
              {category.subcategories.map((s, i) => (
                <li key={s._id} className="flex items-center gap-2 py-1.5 text-sm">
                  <ReorderButtons
                    index={i}
                    total={subIds.length}
                    label={s.name}
                    onMove={(step) =>
                      m.reorderSubcategories({ categoryId: category._id, ids: moveId(subIds, i, step), adminPassword })
                    }
                  />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <EditableName
                      value={s.name}
                      success="Subcategoría guardada correctamente"
                      onSave={(name) => m.renameSubcategory({ id: s._id, name, adminPassword })}
                    />
                    <TranslationStatus
                      status={s.translation}
                      en={s.nameEn}
                      fr={s.nameFr}
                      onRetry={() => m.retrySubcategoryTranslation({ id: s._id, adminPassword })}
                    />
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{s.businessCount} fichas</span>
                  <DeleteWithConfirm
                    name={s.name}
                    linkedCount={s.businessCount}
                    success="Subcategoría eliminada"
                    onDelete={() => m.removeSubcategory({ id: s._id, adminPassword })}
                  />
                </li>
              ))}
            </ul>
          )}
          <AddNameForm
            placeholder="Nueva subcategoría, ej: Refugio"
            buttonLabel="Agregar subcategoría"
            success="Subcategoría guardada correctamente"
            onAdd={(name) => m.createSubcategory({ categoryId: category._id, name, adminPassword })}
          />
        </CollapsibleContent>
      </li>
    </Collapsible>
  );
}

function ImportDefaults() {
  const adminPassword = useRequiredAdminPassword();
  const importDefaults = useMutation(api.categories.importDefaults);
  const { pending, run } = useAdminAction();
  return (
    <Empty className="rounded-2xl border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Tags />
        </EmptyMedia>
        <EmptyTitle>Aún no hay categorías guardadas</EmptyTitle>
        <EmptyDescription>
          Carga las categorías actuales de la guía para editarlas, o crea una nueva arriba.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button size="sm" disabled={pending} onClick={() => run(() => importDefaults({ adminPassword }), "Categorías cargadas")}>
          {pending && <Spinner />} Cargar categorías actuales
        </Button>
      </EmptyContent>
    </Empty>
  );
}

// "Gestión de Categorías": changes show up instantly on the public guide.
export default function CategoryManager() {
  const m = useCategoryMutations();
  const categories = useQuery(api.categories.listForAdmin, { adminPassword: m.adminPassword });

  return (
    <div className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold">
          <FolderTree className="size-6 text-primary" /> Gestión de Categorías
        </h2>
        <p className="text-sm text-muted-foreground">
          Los cambios se ven al instante en la guía de los turistas. Escribe en español: los nombres y descripciones se
          traducen solos al inglés y al francés. Usa las flechas para cambiar el orden. Solo puedes
          eliminar categorías y subcategorías sin emprendimientos asignados.
        </p>
      </div>

      <div className="rounded-2xl border bg-card p-4">
        <p className="pb-2 text-sm font-medium">Nueva categoría</p>
        <AddNameForm
          placeholder="Ej: Bienestar"
          buttonLabel="Agregar"
          success="Categoría guardada correctamente"
          onAdd={(label) => m.createCategory({ label, adminPassword: m.adminPassword })}
        />
      </div>

      {categories === undefined ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-2xl" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <ImportDefaults />
      ) : (
        <ul className="space-y-2">
          {categories.map((c, i) => (
            <CategoryItem
              key={c._id}
              category={c}
              index={i}
              total={categories.length}
              onMove={(step) =>
                m.reorderCategories({
                  ids: moveId(
                    categories.map((x) => x._id),
                    i,
                    step,
                  ),
                  adminPassword: m.adminPassword,
                })
              }
            />
          ))}
        </ul>
      )}
    </div>
  );
}
