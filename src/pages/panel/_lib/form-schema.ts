import { z } from "zod";
import { MAX_PRODUCTS } from "@/convex/lib/catalog.ts";

// Price and duration are optional; a filled price must be a non-negative number.
const productRow = z
  .object({ name: z.string().trim(), duration: z.string().trim().max(60), price: z.string().trim() })
  .refine((p) => p.price === "" || (Number.isFinite(Number(p.price)) && Number(p.price) >= 0), {
    message: "Precio inválido",
    path: ["price"],
  });

// Users type only their handle; strip any pasted URL, "@" or slashes.
const handle = z
  .string()
  .trim()
  .transform((v) =>
    v
      .replace(/^https?:\/\/(www\.)?[^/]+\/?/i, "")
      .replace(/^@+/, "")
      .replace(/^\/+|\/+$/g, ""),
  );

const optionalText = z.string().trim();

export const businessFormSchema = z.object({
  name: z.string().trim().min(1, "Obligatorio").max(80),
  subtitle: z.string().trim().max(120),
  description: z.string().trim().max(3000),
  languages: z.array(z.string()),
  category: z.string().min(1, "Selecciona una categoría"),
  subcategory: z.string().min(1, "Selecciona una subcategoría"),
  products: z.array(productRow).length(MAX_PRODUCTS),
  summerHours: optionalText,
  winterHours: optionalText,
  phone: optionalText.refine((v) => !v || /^\+?[\d\s-]{8,}$/.test(v), "Número inválido"),
  whatsapp: optionalText.refine((v) => !v || /^\+?[\d\s-]{8,}$/.test(v), "Número inválido (incluye código de país)"),
  email: optionalText.refine((v) => !v || z.email().safeParse(v).success, "Correo inválido"),
  website: optionalText,
  instagram: handle,
  facebook: handle,
  tiktok: handle,
  youtube: handle,
  location: z.object({ lat: z.number(), lng: z.number() }).nullable(),
  locality: z.string().min(1, "Selecciona una localidad"),
});

export type BusinessFormValues = z.infer<typeof businessFormSchema>;

export function emptyProducts() {
  return Array.from({ length: MAX_PRODUCTS }, () => ({ name: "", duration: "", price: "" }));
}

export const EMPTY_FORM: BusinessFormValues = {
  name: "",
  subtitle: "",
  description: "",
  languages: [],
  category: "",
  subcategory: "",
  products: emptyProducts(),
  summerHours: "",
  winterHours: "",
  phone: "",
  whatsapp: "",
  email: "",
  website: "",
  instagram: "",
  facebook: "",
  tiktok: "",
  youtube: "",
  location: null,
  locality: "",
};
