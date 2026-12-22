import { ConvexError, v } from "convex/values";
import { mutation, query, type QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel.d.ts";
import { adminPasswordArg, requireAdmin } from "./lib/admin.ts";
import { normalizeName } from "./lib/catalog.ts";
import { ensureOptionsSeeded, loadOptions, readOptionRows, type OptionKind } from "./lib/options.ts";
import { deleteSeoTitle } from "./lib/seo.ts";

const MAX_NAME = 40;
// Businesses are few (hundreds); language usage needs a bounded scan since it is an array field.
const BUSINESS_SCAN = 500;

const kindValidator = v.union(v.literal("language"), v.literal("locality"));

const LABELS: Record<OptionKind, string> = { language: "el idioma", locality: "la localidad" };

function bad(message: string, code = "BAD_REQUEST"): never {
  throw new ConvexError({ code, message });
}

function cleanName(value: string, kind: OptionKind) {
  const name = value.trim().replace(/\s+/g, " ");
  if (!name) bad(`Escribe el nombre de ${LABELS[kind]}`);
  if (name.length > MAX_NAME) bad(`El nombre no puede superar ${MAX_NAME} caracteres`);
  return name;
}

// How many businesses (published, hidden or drafts) use each name of a kind.
async function usageCounts(ctx: QueryCtx, kind: OptionKind, names: string[]) {
  const counts = new Map<string, number>(names.map((n) => [n, 0]));
  if (kind === "locality") {
    await Promise.all(
      names.map(async (name) => {
        const rows = await ctx.db
          .query("businesses")
          .withIndex("by_locality", (q) => q.eq("locality", name))
          .take(BUSINESS_SCAN);
        counts.set(name, rows.length);
      }),
    );
    return counts;
  }
  const businesses = await ctx.db.query("businesses").take(BUSINESS_SCAN);
  for (const b of businesses) {
    for (const l of b.languages) if (counts.has(l)) counts.set(l, (counts.get(l) ?? 0) + 1);
  }
  return counts;
}

// Public: drives filters and the business form.
export const list = query({
  args: {},
  handler: async (ctx) => await loadOptions(ctx),
});

export const listForAdmin = query({
  args: { kind: kindValidator, ...adminPasswordArg },
  handler: async (ctx, { kind, adminPassword }) => {
    requireAdmin(adminPassword);
    const { languages, localities } = await loadOptions(ctx);
    const names = kind === "language" ? languages : localities;
    const counts = await usageCounts(ctx, kind, names);
    return names.map((name) => ({ name, businessCount: counts.get(name) ?? 0 }));
  },
});

export const add = mutation({
  args: { kind: kindValidator, name: v.string(), ...adminPasswordArg },
  handler: async (ctx, { kind, name, adminPassword }) => {
    requireAdmin(adminPassword);
    await ensureOptionsSeeded(ctx, kind);
    const clean = cleanName(name, kind);
    const rows = await readOptionRows(ctx, kind);
    if (rows.some((r) => normalizeName(r.name) === normalizeName(clean)))
      bad(`Ya existe ${LABELS[kind]} "${clean}"`, "CONFLICT");
    await ctx.db.insert("catalogOptions", { kind, name: clean });
    return null;
  },
});

// Blocked while any business still uses the name.
export const remove = mutation({
  args: { kind: kindValidator, name: v.string(), ...adminPasswordArg },
  handler: async (ctx, { kind, name, adminPassword }) => {
    requireAdmin(adminPassword);
    await ensureOptionsSeeded(ctx, kind);
    const rows = await readOptionRows(ctx, kind);
    const row: Doc<"catalogOptions"> | undefined = rows.find((r) => r.name === name);
    if (!row) bad("Ya no existe", "NOT_FOUND");
    const used = (await usageCounts(ctx, kind, [name])).get(name) ?? 0;
    if (used > 0)
      bad(`Hay ${used} emprendimientos que usan "${name}". Cámbialos antes de eliminarlo.`, "CONFLICT");
    await ctx.db.delete("catalogOptions", row._id);
    if (kind === "locality") await deleteSeoTitle(ctx, "locality", name);
    return null;
  },
});
