import type { MutationCtx, QueryCtx } from "../_generated/server";
import { LANGUAGES, LOCALITIES } from "./catalog.ts";

export type OptionKind = "language" | "locality";

export type CatalogOptions = { languages: string[]; localities: string[] };

// Small admin-managed lists (tens of rows), read whole with a fixed cap.
const MAX_OPTIONS = 200;

export const DEFAULT_OPTIONS: Record<OptionKind, readonly string[]> = {
  language: LANGUAGES,
  locality: LOCALITIES,
};

export const FALLBACK_OPTIONS: CatalogOptions = { languages: [...LANGUAGES], localities: [...LOCALITIES] };

export function readOptionRows(ctx: QueryCtx, kind: OptionKind) {
  return ctx.db
    .query("catalogOptions")
    .withIndex("by_kind", (q) => q.eq("kind", kind))
    .take(MAX_OPTIONS);
}

// Before the admin's first change a kind has no rows, so the built-in list is used.
export async function loadOptionNames(ctx: QueryCtx, kind: OptionKind): Promise<string[]> {
  const rows = await readOptionRows(ctx, kind);
  return rows.length === 0 ? [...DEFAULT_OPTIONS[kind]] : rows.map((r) => r.name);
}

export async function loadOptions(ctx: QueryCtx): Promise<CatalogOptions> {
  const [languages, localities] = await Promise.all([
    loadOptionNames(ctx, "language"),
    loadOptionNames(ctx, "locality"),
  ]);
  return { languages, localities };
}

// Copies the built-in list into the database the first time the admin edits it.
export async function ensureOptionsSeeded(ctx: MutationCtx, kind: OptionKind) {
  if ((await readOptionRows(ctx, kind)).length > 0) return;
  for (const name of DEFAULT_OPTIONS[kind]) {
    await ctx.db.insert("catalogOptions", { kind, name });
  }
}
