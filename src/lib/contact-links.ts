export function whatsappLink(phone: string) {
  return `https://wa.me/${phone.replace(/\D/g, "")}`;
}

export function phoneLink(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

// Fixed prefixes shown in the form; the admin types only the handle.
export const SOCIAL_PREFIXES = [
  { name: "instagram", label: "Instagram", prefix: "@", placeholder: "miemprendimiento" },
  { name: "facebook", label: "Facebook", prefix: "https://facebook.com/", placeholder: "miemprendimiento" },
  { name: "tiktok", label: "TikTok", prefix: "https://tiktok.com/@", placeholder: "miemprendimiento" },
  { name: "youtube", label: "YouTube", prefix: "https://youtube.com/", placeholder: "@micanal" },
] as const;

// Accepts a bare handle or a pasted full URL (older records).
function socialLink(base: string, value: string) {
  const v = value.trim();
  if (/^https?:\/\//i.test(v)) return v;
  return base + v.replace(/^@+/, "");
}

export const instagramLink = (v: string) =>
  /instagram\.com/i.test(v) && !/^https?:/i.test(v) ? `https://${v}` : socialLink("https://instagram.com/", v);
export const facebookLink = (v: string) => socialLink("https://facebook.com/", v);
export const tiktokLink = (v: string) => socialLink("https://tiktok.com/@", v);
// YouTube handles keep their "@" (youtube.com/@canal); channel paths don't have one.
export const youtubeLink = (v: string) =>
  /^https?:\/\//i.test(v.trim()) ? v.trim() : `https://youtube.com/${v.trim().replace(/^\/+/, "")}`;

export function emailLink(email: string) {
  return `mailto:${email}`;
}

export function websiteLink(url: string) {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

type Location = { lat: number; lng: number };

type Platform = "android" | "ios" | "other";

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return "android";
  // iPadOS reports itself as Mac; touch support tells them apart.
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  return "other";
}

// Opens the phone's own maps app with a route to the exact pin, so the route can
// be traced with the device GPS and the maps app's offline data even without signal.
// Android forces Google Maps (web fallback if not installed), iOS opens Apple Maps,
// desktops use Google Maps on the web.
export function directionsLink(location?: Location, address?: string) {
  const destination = location ? `${location.lat},${location.lng}` : encodeURIComponent(address ?? "");
  const web = `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
  const platform = detectPlatform();
  if (platform === "android") {
    return `intent://maps.google.com/maps?daddr=${destination}#Intent;scheme=https;package=com.google.android.apps.maps;S.browser_fallback_url=${encodeURIComponent(web)};end`;
  }
  if (platform === "ios") return `maps://?daddr=${destination}&dirflg=d`;
  return web;
}

// Native app links must open in the same window or the phone ignores them.
export function isWebLink(href: string) {
  return /^https?:\/\//i.test(href);
}

export function formatPrice(value: number) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(value);
}
