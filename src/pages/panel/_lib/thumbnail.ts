// Builds a small, compressed copy of a photo for cards and offline storage.
const THUMB_WIDTH = 480;
const THUMB_QUALITY = 0.7;

export async function makeThumbnail(source: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(source);
  const scale = Math.min(1, THUMB_WIDTH / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas no disponible");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", THUMB_QUALITY));
  // Some browsers can't encode WebP; JPEG is a safe fallback.
  if (blob && blob.type === "image/webp") return blob;
  const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", THUMB_QUALITY));
  if (!jpeg) throw new Error("No se pudo crear la miniatura");
  return jpeg;
}

export async function thumbnailFromUrl(url: string): Promise<Blob> {
  const res = await fetch(url);
  if (!res.ok) throw new Error("No se pudo leer la foto");
  return makeThumbnail(await res.blob());
}

export async function uploadBlob(uploadUrl: string, blob: Blob): Promise<string> {
  const res = await fetch(uploadUrl, { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
  if (!res.ok) throw new Error("No se pudo subir la imagen");
  const { storageId } = (await res.json()) as { storageId: string };
  return storageId;
}
