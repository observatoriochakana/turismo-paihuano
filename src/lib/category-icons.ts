import { createElement } from "react";
import {
  Amphora,
  BedDouble,
  CarFront,
  HandHeart,
  House,
  Handshake,
  Landmark,
  Martini,
  ShoppingBag,
  Tag,
  Telescope,
  UtensilsCrossed,
  Wine,
  type LucideIcon,
} from "lucide-react";

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  alojar: BedDouble,
  comer: UtensilsCrossed,
  dondebeber: Martini,
  beber: Wine,
  comprar: ShoppingBag,
  hacer: Telescope,
  visitar: Landmark,
  arte: Amphora,
  servicios: CarFront,
  asociacion: Handshake,
  terapia: HandHeart,
  propiedades: House,
};

// Categories created from "Mi panel" get a generic tag icon.
export function categoryIcon(slug: string): LucideIcon {
  return CATEGORY_ICONS[slug] ?? Tag;
}

export function CategoryIcon({ slug, className }: { slug: string; className?: string }) {
  return createElement(categoryIcon(slug), { className });
}
