import { useState } from "react";
import type L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { Crosshair, MapPin } from "lucide-react";
import { toast } from "sonner";
import "leaflet/dist/leaflet.css";
import { Button } from "@/components/ui/button.tsx";
import { DEFAULT_CENTER, PIN_ICON, TILE_ATTRIBUTION, TILE_URL, type LatLng } from "@/lib/map-pin.ts";

export type { LatLng };

function ClickToPlace({ onPick }: { onPick: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

function MyLocationButton({ onPick }: { onPick: (p: LatLng) => void }) {
  const map = useMap();
  const [locating, setLocating] = useState(false);

  const locate = () => {
    if (!("geolocation" in navigator)) {
      toast.error("Tu navegador no permite obtener la ubicación");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        onPick(p);
        map.setView([p.lat, p.lng], 16);
        setLocating(false);
      },
      () => {
        toast.error("No se pudo obtener tu ubicación. Revisa los permisos del navegador.");
        setLocating(false);
      },
    );
  };

  return (
    <div className="absolute right-3 top-3 z-[1000]">
      <Button type="button" size="sm" variant="secondary" onClick={locate} disabled={locating} className="shadow-md">
        <Crosshair className="size-4" /> {locating ? "Buscando..." : "Mi ubicación"}
      </Button>
    </div>
  );
}

type LocationPickerProps = {
  value: LatLng | null;
  onChange: (value: LatLng) => void;
};

export default function LocationPicker({ value, onChange }: LocationPickerProps) {
  const center = value ?? DEFAULT_CENTER;
  return (
    <div className="space-y-2">
      <div className="relative isolate overflow-hidden rounded-xl border">
        <MapContainer center={[center.lat, center.lng]} zoom={value ? 16 : 12} className="h-72 w-full sm:h-80">
          <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
          <ClickToPlace onPick={onChange} />
          <MyLocationButton onPick={onChange} />
          {value && (
            <Marker
              position={[value.lat, value.lng]}
              icon={PIN_ICON}
              draggable
              eventHandlers={{
                dragend: (e) => {
                  const p = (e.target as L.Marker).getLatLng();
                  onChange({ lat: p.lat, lng: p.lng });
                },
              }}
            />
          )}
        </MapContainer>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <MapPin className="size-3.5 shrink-0 text-primary" />
        {value
          ? `Ubicación marcada: ${value.lat.toFixed(5)}, ${value.lng.toFixed(5)} (puedes arrastrar el pin)`
          : "Navega por el mapa y haz clic en el lugar exacto del negocio."}
      </p>
    </div>
  );
}
