import { ConvexError, v } from "convex/values";

// Checked only on the server so the password never ships in the browser bundle.
// An ADMIN_PASSWORD secret, if set, overrides the default.
const DEFAULT_ADMIN_PASSWORD = "tierra12345";

export const ADMIN_OWNER = "admin";

export const adminPasswordArg = { adminPassword: v.string() };

export function isAdminPassword(password: string) {
  return password === (process.env.ADMIN_PASSWORD ?? DEFAULT_ADMIN_PASSWORD);
}

export function requireAdmin(password: string) {
  if (!isAdminPassword(password)) {
    throw new ConvexError({ code: "FORBIDDEN", message: "Contraseña de administrador incorrecta" });
  }
}
