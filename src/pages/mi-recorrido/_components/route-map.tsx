import { useEffect } from "react";
import { Link } from "react-router-dom";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { DEFAULT_CENTER, PIN_ICON, TILE_ATTRIBUTION, TILE_URL, type LatLng } from "@/lib/map-pin.ts";
import { useLocalePath } from "@/hooks/use-locale-path.ts";

export type RoutePin = { id: string; name: string; locality?: string; location: LatLng };

// Keeps every pin in view whenever the route changes.
function FitToPins({ pins }: { pins: RoutePin[] }) {
  const map = useMap();
  const signature = pins.map((p) => p.id).join(",");
  useEffect(() => {
    if (pins.length === 0) return;
    if (pins.length === 1) {
      map.setView([pins[0].location.lat, pins[0].location.lng], 14);
      return;
    }
    map.fitBounds(
      pins.map((p) => [p.location.lat, p.location.lng] as [number, number]),
      { padding: [40, 40], maxZoom: 15 },
    );
    // The signature captures every change in the set of pins.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, signature]);
  return null;
}

export default function RouteMap({ pins }: { pins: RoutePin[] }) {
  const lp = useLocalePath();
  return (
    <div className="relative isolate overflow-hidden rounded-2xl border shadow-sm">
      <MapContainer center={[DEFAULT_CENTER.lat, DEFAULT_CENTER.lng]} zoom={11} className="h-72 w-full sm:h-96">
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
        <FitToPins pins={pins} />
        {pins.map((pin) => (
          <Marker key={pin.id} position={[pin.location.lat, pin.location.lng]} icon={PIN_ICON}>
            <Popup>
              <Link to={lp(`/emprendimiento/${pin.id}`)} className="font-serif text-base font-semibold">
                {pin.name}
              </Link>
              {pin.locality && <span className="block text-xs">{pin.locality}</span>}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
