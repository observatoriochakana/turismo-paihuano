import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { toast } from "sonner";
import { FileText } from "lucide-react";
import { api } from "@/convex/_generated/api.js";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { MAX_PRODUCTS, findCategory, hasDuration } from "@/convex/lib/catalog.ts";
import { useCatalog } from "@/hooks/use-catalog.ts";
import { useCatalogOptions } from "@/hooks/use-catalog-options.ts";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group.tsx";
import { SOCIAL_PREFIXES } from "@/lib/contact-links.ts";
import { cn } from "@/lib/utils.ts";
import { businessFormSchema, type BusinessFormValues } from "../_lib/form-schema.ts";
import PhotoSlots from "./photo-slots.tsx";
import LocationPicker from "./location-picker.tsx";
import type { PhotoSlot } from "../_lib/photo-slot.ts";
import { useRequiredAdminPassword } from "@/lib/admin-session.ts";
import { makeThumbnail, thumbnailFromUrl, uploadBlob } from "../_lib/thumbnail.ts";

type BusinessFormProps = {
  businessId?: Id<"businesses">;
  isDraft?: boolean;
  defaultValues: BusinessFormValues;
  defaultPhotos: PhotoSlot[];
  defaultThumbId?: Id<"_storage">;
  onDone: () => void;
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border bg-card p-5">
      <h3 className="font-serif text-lg font-semibold">{title}</h3>
      {children}
    </section>
  );
}

export default function BusinessForm({
  businessId,
  isDraft,
  defaultValues,
  defaultPhotos,
  defaultThumbId,
  onDone,
}: BusinessFormProps) {
  const form = useForm<BusinessFormValues>({
    resolver: zodResolver(businessFormSchema),
    defaultValues,
  });
  const [photos, setPhotos] = useState<PhotoSlot[]>(defaultPhotos);
  const [saving, setSaving] = useState(false);
  const adminPassword = useRequiredAdminPassword();
  const generateUploadUrl = useMutation(api.businesses.generateUploadUrl);
  const create = useMutation(api.businesses.create);
  const update = useMutation(api.businesses.update);
  const saveDraft = useMutation(api.businesses.saveDraft);

  const catalog = useCatalog();
  const { languages: languageOptions, localities: localityOptions } = useCatalogOptions();
  const category = findCategory(catalog, useWatch({ control: form.control, name: "category" }));
  const withDuration = hasDuration(category?.slug);

  const uploadPhoto = async (slot: PhotoSlot): Promise<Id<"_storage">> => {
    if (slot.kind === "existing") return slot.storageId;
    if (slot.kind === "empty") throw new Error("Falta una foto");
    const url = await generateUploadUrl({ adminPassword });
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": slot.file.type }, body: slot.file });
    if (!res.ok) throw new Error("No se pudo subir la foto");
    const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };
    return storageId;
  };

  const firstPhoto = (slots: PhotoSlot[]) => slots.find((p) => p.kind !== "empty");

  // Reuses the saved thumbnail while the main photo is unchanged; otherwise builds a new one.
  const resolveThumb = async (): Promise<Id<"_storage"> | undefined> => {
    const main = firstPhoto(photos);
    if (!main) return undefined;
    const original = firstPhoto(defaultPhotos);
    if (defaultThumbId && main.kind === "existing" && original?.kind === "existing" && original.storageId === main.storageId)
      return defaultThumbId;
    try {
      const blob = main.kind === "new" ? await makeThumbnail(main.file) : await thumbnailFromUrl(main.url);
      return (await uploadBlob(await generateUploadUrl({ adminPassword }), blob)) as Id<"_storage">;
    } catch {
      // Thumbnail is an optimization; cards fall back to the full photo.
      return undefined;
    }
  };

  const toPayload = async (values: BusinessFormValues) => ({
    ...values,
    location: values.location ?? undefined,
    thumbId: await resolveThumb(),
    photoIds: await Promise.all(photos.filter((p) => p.kind !== "empty").map(uploadPhoto)),
    products: values.products
      .filter((p) => p.name.trim())
      .map((p) => ({
        name: p.name.trim(),
        price: p.price.trim() === "" ? undefined : Number(p.price),
        // Duration is only kept for "Qué hacer" and "Terapia".
        duration: withDuration && p.duration.trim() ? p.duration.trim() : undefined,
      })),
  });

  const run = async (task: () => Promise<void>) => {
    setSaving(true);
    try {
      await task();
      onDone();
    } catch (error) {
      const message =
        error instanceof ConvexError
          ? (error.data as { message: string }).message
          : error instanceof Error
            ? error.message
            : "No se pudo guardar";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const onSubmit = async (values: BusinessFormValues) => {
    await run(async () => {
      const payload = await toPayload(values);
      if (businessId) await update({ id: businessId, adminPassword, ...payload });
      else await create({ adminPassword, ...payload });
      toast.success("Emprendimiento publicado");
    });
  };

  // Skips validation on purpose so incomplete progress can be saved.
  const onSaveDraft = async () => {
    const values = form.getValues();
    await run(async () => {
      const payload = await toPayload(values);
      await saveDraft({
        id: businessId,
        adminPassword,
        ...payload,
        name: payload.name.trim() || "Borrador sin nombre",
      });
      toast.success("Borrador guardado");
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <p className="rounded-2xl border bg-accent/40 p-3 text-sm">
          Solo el nombre, la categoría, la subcategoría y la localidad son obligatorios. Lo que dejes en blanco no se mostrará en la ficha.
        </p>
        <Section title="Información básica">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Nombre del Emprendimiento</FormLabel>
                <FormControl>
                  <Input placeholder="Cabañas Las Estrellas" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="subtitle"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Subtítulo / Eslogan</FormLabel>
                <FormControl>
                  <Input placeholder="Descanso bajo el cielo más limpio" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="space-y-2">
            <p className="text-sm font-medium">Fotos (hasta 3)</p>
            <PhotoSlots slots={photos} onChange={setPhotos} />
          </div>
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Descripción</FormLabel>
                <FormControl>
                  <Textarea rows={5} placeholder="Cuéntales a los turistas qué hace especial a tu negocio..." {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </Section>

        <Section title="Categoría">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Categoría</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(v) => {
                      field.onChange(v);
                      form.setValue("subcategory", "");
                    }}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Selecciona" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {catalog.map((c) => (
                        <SelectItem key={c.slug} value={c.slug}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="subcategory"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Subcategoría</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange} disabled={!category}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Selecciona" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {category?.subcategories.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <FormField
            control={form.control}
            name="languages"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Idiomas hablados por el personal</FormLabel>
                <div className="flex flex-wrap gap-2">
                  {languageOptions.map((lang) => {
                    const selected = field.value.includes(lang);
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() =>
                          field.onChange(selected ? field.value.filter((l) => l !== lang) : [...field.value, lang])
                        }
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-sm transition-colors cursor-pointer",
                          selected ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                        )}
                      >
                        {lang}
                      </button>
                    );
                  })}
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
        </Section>

        <Section title="Productos (hasta 5)">
          <div className="space-y-2">
            {Array.from({ length: MAX_PRODUCTS }, (_, i) => (
              <div
                key={i}
                className={cn("grid gap-2", withDuration ? "grid-cols-[1fr_7rem_7rem] sm:grid-cols-[1fr_9rem_8rem]" : "grid-cols-[1fr_8rem]")}
              >
                <FormField
                  control={form.control}
                  name={`products.${i}.name`}
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input placeholder={`Producto ${i + 1}`} {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                {withDuration && (
                  <FormField
                    control={form.control}
                    name={`products.${i}.duration`}
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <Input placeholder="Duración" aria-label="Duración (opcional)" {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                )}
                <FormField
                  control={form.control}
                  name={`products.${i}.price`}
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input type="number" min={0} inputMode="numeric" placeholder="Precio" aria-label="Precio (opcional)" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              {withDuration ? "Duración y precio son opcionales (ej: 2 horas)." : "El precio es opcional."}
            </p>
            <p className="text-sm text-destructive">{form.formState.errors.products?.root?.message ?? form.formState.errors.products?.message}</p>
          </div>
        </Section>

        <Section title="Horarios de atención">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="summerHours"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Horario de Verano</FormLabel>
                  <FormControl>
                    <Textarea rows={3} placeholder="Lun a Dom: 09:00 - 22:00" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="winterHours"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Horario de Invierno</FormLabel>
                  <FormControl>
                    <Textarea rows={3} placeholder="Mar a Dom: 10:00 - 19:00" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </Section>

        <Section title="Contacto y ubicación">
          <FormField
            control={form.control}
            name="locality"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Localidad</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full sm:w-1/2">
                      <SelectValue placeholder="Selecciona la localidad" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {localityOptions.map((l) => (
                      <SelectItem key={l} value={l}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                { name: "phone", label: "Teléfono", placeholder: "+56 51 234 5678" },
                { name: "whatsapp", label: "WhatsApp", placeholder: "+56 9 1234 5678" },
                { name: "email", label: "E-mail", placeholder: "contacto@ejemplo.cl" },
                { name: "website", label: "Página Web", placeholder: "www.ejemplo.cl" },
              ] as const
            ).map((f) => (
              <FormField
                key={f.name}
                control={form.control}
                name={f.name}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{f.label}</FormLabel>
                    <FormControl>
                      <Input placeholder={f.placeholder} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
            {SOCIAL_PREFIXES.map((s) => (
              <FormField
                key={s.name}
                control={form.control}
                name={s.name}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{s.label}</FormLabel>
                    <InputGroup>
                      <InputGroupAddon className="pr-0 text-muted-foreground">{s.prefix}</InputGroupAddon>
                      <FormControl>
                        <InputGroupInput className="pl-0.5" placeholder={s.placeholder} {...field} />
                      </FormControl>
                    </InputGroup>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
          </div>
          <FormField
            control={form.control}
            name="location"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Ubicación en el mapa</FormLabel>
                <LocationPicker value={field.value} onChange={field.onChange} />
                <FormMessage />
              </FormItem>
            )}
          />
        </Section>

        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onDone} disabled={saving}>
            Cancelar
          </Button>
          <Button type="button" variant="secondary" size="lg" onClick={onSaveDraft} disabled={saving}>
            <FileText className="size-4" /> Guardar borrador
          </Button>
          <Button type="submit" size="lg" disabled={saving}>
            {saving && <Spinner />}
            {businessId && !isDraft ? "Guardar cambios" : "Publicar emprendimiento"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
