// Device footprint used to count devices per paid email. Built only from traits that
// survive clearing the browser cache, so re-entering the email on the same phone
// produces the same id and is not counted as a new device.

function canvasTrait(): string {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 220;
    canvas.height = 30;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    ctx.textBaseline = "top";
    ctx.font = "16px Arial";
    ctx.fillStyle = "#f60";
    ctx.fillRect(100, 1, 60, 20);
    ctx.fillStyle = "#069";
    ctx.fillText("Ruta Local Elqui ✓", 2, 4);
    return canvas.toDataURL();
  } catch {
    return "";
  }
}

export function deviceTraits(): string {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return [
    // Version numbers are dropped so browser updates don't create a "new" device.
    navigator.userAgent.replace(/[\d._]+/g, ""),
    navigator.platform,
    navigator.hardwareConcurrency ?? "",
    nav.deviceMemory ?? "",
    navigator.maxTouchPoints ?? "",
    // Sorted so portrait/landscape give the same value.
    [screen.width, screen.height].sort((a, b) => a - b).join("x"),
    screen.colorDepth,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    canvasTrait(),
  ].join("|");
}

export async function getDeviceId(): Promise<string> {
  const bytes = new TextEncoder().encode(deviceTraits());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
