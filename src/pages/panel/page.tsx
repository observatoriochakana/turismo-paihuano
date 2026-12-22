import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { LogOut, Plus, ShieldCheck, Store, Trash2, Unlock } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import type { Doc } from "@/convex/_generated/dataModel.d.ts";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { setAdminPassword, useAdminPassword, useRequiredAdminPassword } from "@/lib/admin-session.ts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog.tsx";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty.tsx";
import BusinessForm from "./_components/business-form.tsx";
import AdminStats from "./_components/admin-stats.tsx";
import BusinessRow from "./_components/business-row.tsx";
import { Input } from "@/components/ui/input.tsx";
import { cn } from "@/lib/utils.ts";
import AdminLogin from "./_components/admin-login.tsx";
import EntrepreneurAccess from "./_components/entrepreneur-access.tsx";
import ReleaseEmailDialog from "./_components/release-email-dialog.tsx";
import ThumbnailBackfill from "./_components/thumbnail-backfill.tsx";
import FinanceModule from "./_components/finance-module.tsx";
import DonorsManager from "./_components/donors-manager.tsx";
import SubscribersList from "./_components/subscribers-list.tsx";
import CategoryManager from "./_components/category-manager.tsx";
import OptionsManager from "./_components/options-manager.tsx";
import FaqManager from "./_components/faq-manager.tsx";
import SeoManager from "./_components/seo-manager.tsx";
import HomeTextManager from "./_components/home-text-manager.tsx";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { emptySlots, type PhotoSlot } from "./_lib/photo-slot.ts";
import { EMPTY_FORM, emptyProducts, type BusinessFormValues } from "./_lib/form-schema.ts";

type MyBusiness = Doc<"businesses"> & {
  photoUrls: string[];
  visits: number;
  profileViews: number;
  avgRating: number;
  ratingCount: number;
};
type StatusFilter = "all" | "visible" | "hidden" | "draft";
const STATUS_FILTERS: { id: StatusFilter; label: string; match: (b: MyBusiness) => boolean }[] = [
  { id: "all", label: "Todos", match: () => true },
  { id: "visible", label: "Publicados", match: (b) => !b.hidden && !b.draft },
  { id: "hidden", label: "Ocultos", match: (b) => !!b.hidden && !b.draft },
  { id: "draft", label: "Borradores", match: (b) => !!b.draft },
];

type Editing = { mode: "list" } | { mode: "new" } | { mode: "edit"; business: MyBusiness };

function toFormValues(b: MyBusiness): BusinessFormValues {
  const products = emptyProducts();
  b.products.forEach(
    (p, i) => (products[i] = { name: p.name, duration: p.duration ?? "", price: p.price === undefined ? "" : String(p.price) }),
  );
  return {
    name: b.name,
    subtitle: b.subtitle,
    description: b.description,
    languages: b.languages,
    category: b.category,
    subcategory: b.subcategory,
    products,
    summerHours: b.summerHours,
    winterHours: b.winterHours,
    phone: b.phone ?? "",
    whatsapp: b.whatsapp,
    email: b.email,
    website: b.website,
    instagram: (b.instagram ?? "").replace(/^@/, ""),
    facebook: b.facebook ?? "",
    tiktok: b.tiktok ?? "",
    youtube: b.youtube ?? "",
    location: b.location ?? null,
    locality: b.locality,
  };
}

function toPhotoSlots(b: MyBusiness): PhotoSlot[] {
  // Drafts may have fewer than 3 photos; pad with empty slots.
  const slots: PhotoSlot[] = b.photoIds.map((storageId, i) => ({ kind: "existing", storageId, url: b.photoUrls[i] ?? "" }));
  return [...slots, ...emptySlots()].slice(0, Math.max(slots.length, emptySlots().length));
}

function DeleteButton({ business }: { business: MyBusiness }) {
  const remove = useMutation(api.businesses.remove);
  const adminPassword = useRequiredAdminPassword();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label="Eliminar">
          <Trash2 className="size-4 text-destructive" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Eliminar "{business.name}"?</AlertDialogTitle>
          <AlertDialogDescription>Esta acción no se puede deshacer.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={async () => {
              await remove({ id: business._id, adminPassword });
              toast.success("Emprendimiento eliminado");
            }}
          >
            Eliminar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function PanelContent({ adminPassword }: { adminPassword: string }) {
  const businesses = useQuery(api.businesses.listAll, { adminPassword });
  const [editing, setEditing] = useState<Editing>({ mode: "list" });
  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");

  if (editing.mode !== "list") {
    const isEdit = editing.mode === "edit";
    return (
      <div className="space-y-4">
        <h2 className="font-serif text-2xl font-semibold">
          {isEdit ? "Editar emprendimiento" : "Agregar nuevo emprendimiento"}
        </h2>
        <BusinessForm
          businessId={isEdit ? editing.business._id : undefined}
          isDraft={isEdit && !!editing.business.draft}
          defaultValues={isEdit ? toFormValues(editing.business) : EMPTY_FORM}
          defaultThumbId={isEdit ? editing.business.thumbId : undefined}
          defaultPhotos={isEdit ? toPhotoSlots(editing.business) : emptySlots()}
          onDone={() => setEditing({ mode: "list" })}
        />
      </div>
    );
  }

  if (businesses === undefined) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full rounded-2xl" />
        ))}
      </div>
    );
  }

  const counts: Record<StatusFilter, number> = {
    all: businesses.length,
    visible: businesses.filter((b) => !b.hidden && !b.draft).length,
    hidden: businesses.filter((b) => b.hidden && !b.draft).length,
    draft: businesses.filter((b) => b.draft).length,
  };
  const term = search.trim().toLowerCase();
  const shown = businesses
    .filter((b) => STATUS_FILTERS.find((x) => x.id === status)?.match(b) && (!term || b.name.toLowerCase().includes(term)))
    .sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-primary">
            <ShieldCheck className="size-4" /> Administrador
          </p>
          <h1 className="font-serif text-3xl font-semibold">Panel de la guía</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => setEditing({ mode: "new" })}>
            <Plus className="size-4" /> Agregar emprendimiento
          </Button>
          <ReleaseEmailDialog />
          <Button variant="ghost" size="icon" aria-label="Salir del panel" onClick={() => setAdminPassword(null)}>
            <LogOut className="size-4" />
          </Button>
        </div>
      </div>

      <AdminStats businesses={businesses} />
      <ThumbnailBackfill businesses={businesses} />

      <div className="flex items-start gap-2 rounded-2xl border bg-accent/40 p-3 text-sm">
        <Unlock className="size-4 shrink-0 translate-y-0.5 text-primary" />
        <p>
          Como administrador tienes la guía completa desbloqueada: todas las{" "}
          <Link to="/" className="font-medium text-primary underline-offset-4 hover:underline">
            categorías y filtros
          </Link>{" "}
          sin pagar.
        </p>
      </div>

      <Tabs defaultValue="businesses" className="gap-4">
        <TabsList className="h-auto w-full flex-wrap">
          <TabsTrigger value="businesses">Emprendimientos</TabsTrigger>
          <TabsTrigger value="categories">Categorías</TabsTrigger>
          <TabsTrigger value="options">Idiomas y Localidades</TabsTrigger>
          <TabsTrigger value="finance">Finanzas</TabsTrigger>
          <TabsTrigger value="donors">Donantes</TabsTrigger>
          <TabsTrigger value="guide">Guía</TabsTrigger>
          <TabsTrigger value="faqs">Preguntas frecuentes</TabsTrigger>
          <TabsTrigger value="seo">Optimización SEO</TabsTrigger>
          <TabsTrigger value="home">Texto de portada</TabsTrigger>
        </TabsList>
        <TabsContent value="home">
          <HomeTextManager />
        </TabsContent>
        <TabsContent value="seo">
          <SeoManager />
        </TabsContent>
        <TabsContent value="faqs">
          <FaqManager />
        </TabsContent>
        <TabsContent value="categories">
          <CategoryManager />
        </TabsContent>
        <TabsContent value="options">
          <OptionsManager />
        </TabsContent>
        <TabsContent value="guide">
          <SubscribersList />
        </TabsContent>
        <TabsContent value="finance">
          <FinanceModule />
        </TabsContent>
        <TabsContent value="donors">
          <DonorsManager />
        </TabsContent>
        <TabsContent value="businesses" className="space-y-6">
      <div className="space-y-3">
        <h2 className="font-serif text-2xl font-semibold">Emprendimientos</h2>
        <Input placeholder="Buscar por nombre..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="flex gap-2 overflow-x-auto pb-1">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatus(f.id)}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-sm transition-colors cursor-pointer",
                status === f.id ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
              )}
            >
              {f.label} ({counts[f.id]})
            </button>
          ))}
        </div>
      </div>

      {businesses.length === 0 ? (
        <Empty className="rounded-2xl border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Store />
            </EmptyMedia>
            <EmptyTitle>Todavía no hay emprendimientos</EmptyTitle>
            <EmptyDescription>Agrega el primero para que los turistas lo encuentren.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button size="sm" onClick={() => setEditing({ mode: "new" })}>
              Agregar nuevo emprendimiento
            </Button>
          </EmptyContent>
        </Empty>
      ) : shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          Ningún emprendimiento coincide con este filtro.
        </p>
      ) : (
        <ul className="space-y-3">
          {shown.map((b) => (
            <BusinessRow
              key={b._id}
              business={b}
              onEdit={() => setEditing({ mode: "edit", business: b })}
              deleteButton={<DeleteButton business={b} />}
            />
          ))}
        </ul>
      )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function PanelPage() {
  const adminPassword = useAdminPassword();
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      {/* Private admin area: keep it out of search results instead of adding filler text. */}
      <meta name="robots" content="noindex, nofollow" />
      {adminPassword ? (
        <PanelContent adminPassword={adminPassword} />
      ) : (
        <Tabs defaultValue="admin" className="mx-auto max-w-sm gap-4">
          <TabsList className="w-full">
            <TabsTrigger value="admin">Administrador</TabsTrigger>
            <TabsTrigger value="entrepreneur">Emprendedor</TabsTrigger>
          </TabsList>
          <TabsContent value="admin">
            <AdminLogin />
          </TabsContent>
          <TabsContent value="entrepreneur">
            <EntrepreneurAccess />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
