import type { LucideIcon } from "lucide-react";
import { Cloud, CloudDrizzle, CloudFog, CloudMoon, CloudRain, CloudSnow, CloudSun, Moon, Sun } from "lucide-react";

// WMO weather codes used by Open-Meteo, grouped into simple Spanish labels.
export function describeWeather(code: number, isDay: boolean): { label: string; Icon: LucideIcon } {
  if (code === 0) return { label: "Despejado", Icon: isDay ? Sun : Moon };
  if (code <= 2) return { label: "Parcialmente nublado", Icon: isDay ? CloudSun : CloudMoon };
  if (code === 3) return { label: "Nublado", Icon: Cloud };
  if (code <= 48) return { label: "Neblina", Icon: CloudFog };
  if (code <= 57) return { label: "Llovizna", Icon: CloudDrizzle };
  if (code <= 67 || (code >= 80 && code <= 82)) return { label: "Lluvia", Icon: CloudRain };
  if (code <= 77 || code === 85 || code === 86) return { label: "Nieve", Icon: CloudSnow };
  return { label: "Tormenta", Icon: CloudRain };
}

export type SkyRating = { label: string; detail: string; level: 0 | 1 | 2 | 3 };

// Stargazing outlook from tonight's clouds and how bright the moon is.
export function rateSky(nightCloudCover: number | null, illumination: number): SkyRating {
  if (nightCloudCover !== null && nightCloudCover >= 70) {
    return { label: "Cielo cubierto", detail: "Las nubes dificultarán la observación esta noche.", level: 0 };
  }
  const cloudy = nightCloudCover !== null && nightCloudCover >= 35;
  if (cloudy) {
    return { label: "Regular", detail: "Algunas nubes podrían tapar parte del cielo.", level: 1 };
  }
  if (illumination < 0.3) {
    return { label: "Excelente", detail: "Cielo oscuro: ideal para ver la Vía Láctea.", level: 3 };
  }
  if (illumination < 0.7) {
    return { label: "Buena", detail: "La luna ilumina parte del cielo; se ven bien estrellas y planetas.", level: 2 };
  }
  return { label: "Noche de luna", detail: "Luna brillante: ideal para observarla; la Vía Láctea se verá tenue.", level: 1 };
}
