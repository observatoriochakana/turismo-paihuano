import { useRef } from "react";
import { ImagePlus, X } from "lucide-react";
import type { PhotoSlot } from "../_lib/photo-slot.ts";

type PhotoSlotsProps = {
  slots: PhotoSlot[];
  onChange: (slots: PhotoSlot[]) => void;
};

export default function PhotoSlots({ slots, onChange }: PhotoSlotsProps) {
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  const setSlot = (index: number, slot: PhotoSlot) => {
    onChange(slots.map((s, i) => (i === index ? slot : s)));
  };

  return (
    <div className="grid grid-cols-3 gap-2">
      {slots.map((slot, i) => (
        <div key={i} className="relative aspect-square overflow-hidden rounded-xl border-2 border-dashed bg-muted">
          {slot.kind === "empty" ? (
            <button
              type="button"
              onClick={() => inputs.current[i]?.click()}
              className="flex size-full flex-col items-center justify-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <ImagePlus className="size-6" />
              Foto {i + 1}
            </button>
          ) : (
            <>
              <img src={slot.url} alt={`Foto ${i + 1}`} className="size-full object-cover" />
              <button
                type="button"
                onClick={() => setSlot(i, { kind: "empty" })}
                aria-label="Quitar foto"
                className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-black/60 text-white cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </>
          )}
          <input
            ref={(el) => {
              inputs.current[i] = el;
            }}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) setSlot(i, { kind: "new", file, url: URL.createObjectURL(file) });
              e.target.value = "";
            }}
          />
        </div>
      ))}
    </div>
  );
}
