import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel.d.ts";
import { locationValidator, productValidator } from "./schema.ts";
import { MAX_PRODUCTS, PHOTO_COUNT } from "./lib/catalog.ts";
import { loadOptions } from "./lib/options.ts";
import { isValidSubcategory, loadCatalog } from "./lib/categories.ts";
import { bumpStats, getStats } from "./lib/stats.ts";
import { pickFeatured } from "./lib/featured.ts";
import { ADMIN_OWNER, adminPasswordArg, isAdminPassword, requireAdmin } from "./lib/admin.ts";
import { internal } from "./_generated/api";

const businessFields = {
  name: v.string(),
  subtitle: v.string(),
  photoIds: v.array(v.id("_storage")),
  thumbId: v.optional(v.id("_storage")),
  description: v.string(),
  languages: v.array(v.string()),
  category: v.string(),
  subcategory: v.string(),
  products: v.array(productValidator),
  summerHours: v.string(),
  winterHours: v.string(),
  phone: v.string(),
  whatsapp: v.string(),
  email: v.string(),
  website: v.string(),
  instagram: v.string(),
  facebook: v.string(),
  tiktok: v.string(),
  youtube: v.string(),
  location: v.optional(locationValidator),
  locality: v.string(),
};

type BusinessInput = {
  name: string;
  subtitle: string;
  photoIds: Id<"_storage">[];
  thumbId?: Id<"_storage">;
  description: string;
  languages: string[];
  category: string;
  subcategory: string;
  products: { name: string; price?: number; duration?: string }[];
  summerHours: string;
  winterHours: string;
  phone: string;
  whatsapp: string;
  email: string;
  website: string;
  instagram: string;
  facebook: string;
  tiktok: string;
  youtube: string;
  location?: { lat: number; lng: number };
  locality: string;
};

function bad(message: string): never {
  throw new ConvexError({ code: "BAD_REQUEST", message });
}

// Only name, category, subcategory and locality are required; empty fields are hidden publicly.
async function validate(ctx: QueryCtx, input: BusinessInput) {
  if (!input.name.trim()) bad("El nombre es obligatorio");
  if (!(await isValidSubcategory(ctx, input.category, input.subcategory))) bad("Selecciona categoría y subcategoría");
  if (!input.locality) bad("Selecciona una localidad");
  await validateDraft(ctx, input);
  if (input.products.some((p) => !p.name.trim())) bad("Cada producto necesita un nombre");
  if (input.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) bad("Correo inválido");
  if (input.location) {
    const { lat, lng } = input.location;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180)
      bad("Ubicación inválida");
  }
}

async function withPhotoUrls(ctx: QueryCtx, business: Doc<"businesses">) {
  const [photoUrls, thumbUrl, stats] = await Promise.all([
    Promise.all(business.photoIds.map((id) => ctx.storage.getUrl(id))),
    business.thumbId ? ctx.storage.getUrl(business.thumbId) : null,
    getStats(ctx, business._id),
  ]);
  const prices = business.products.map((p) => p.price).filter((p): p is number => p !== undefined);
  const ratingCount = stats?.ratingCount ?? 0;
  // Photo id + url pairs so each photo can carry its own "me gusta".
  const photos = business.photoIds
    .map((id, i) => ({ id, url: photoUrls[i] ?? null }))
    .filter((p): p is { id: Id<"_storage">; url: string } => p.url !== null);
  return {
    ...business,
    photos,
    photoUrls: photoUrls.filter((u): u is string => u !== null),
    thumbUrl,
    minPrice: prices.length ? Math.min(...prices) : null,
    ratingCount,
    avgRating: ratingCount > 0 ? (stats?.ratingSum ?? 0) / ratingCount : 0,
    visits: stats?.visits ?? 0,
    profileViews: stats?.profileViews ?? 0,
  };
}

// Public views never expose the owner identifier or the affiliate visit counter.
export async function publicView(ctx: QueryCtx, business: Doc<"businesses">) {
  const { ownerTokenIdentifier: _owner, visits: _visits, ...rest } = await withPhotoUrls(ctx, business);
  return rest;
}

export function isVisible(business: Doc<"businesses">) {
  return !business.hidden && !business.draft;
}

// Locality and languages must exist in the admin-managed lists.
async function validateDraft(
  ctx: QueryCtx,
  input: { photoIds: unknown[]; products: { price?: number }[]; locality: string; languages: string[] },
) {
  const { languages, localities } = await loadOptions(ctx);
  if (input.locality && !localities.includes(input.locality)) bad("Localidad inválida");
  if (input.languages.some((l) => !languages.includes(l))) bad("Idioma inválido");
  if (input.photoIds.length > PHOTO_COUNT) bad("Máximo 3 fotos");
  if (input.products.length > MAX_PRODUCTS) bad("Máximo 5 productos");
  if (input.products.some((p) => p.price !== undefined && (!Number.isFinite(p.price) || p.price < 0)))
    bad("Precio inválido");
}

async function deleteReplacedPhotos(
  ctx: MutationCtx,
  old: { photoIds: Id<"_storage">[]; thumbId?: Id<"_storage"> },
  next: { photoIds: Id<"_storage">[]; thumbId?: Id<"_storage"> },
) {
  const removed = old.photoIds.filter((p) => !next.photoIds.includes(p));
  if (old.thumbId && old.thumbId !== next.thumbId) removed.push(old.thumbId);
  await Promise.all(removed.map((p) => ctx.storage.delete(p)));
}

async function requireBusiness(ctx: MutationCtx, id: Id<"businesses">) {
  const business = await ctx.db.get("businesses", id);
  if (!business) throw new ConvexError({ code: "NOT_FOUND", message: "No encontrado" });
  return business;
}

export const setHidden = mutation({
  args: { id: v.id("businesses"), hidden: v.boolean(), ...adminPasswordArg },
  handler: async (ctx, { id, hidden, adminPassword }) => {
    requireAdmin(adminPassword);
    await requireBusiness(ctx, id);
    await ctx.db.patch("businesses", id, { hidden });
    return null;
  },
});

// Used by the panel to backfill thumbnails for businesses saved before thumbnails existed.
export const setThumbnail = mutation({
  args: { id: v.id("businesses"), thumbId: v.id("_storage"), ...adminPasswordArg },
  handler: async (ctx, { id, thumbId, adminPassword }) => {
    requireAdmin(adminPassword);
    const business = await requireBusiness(ctx, id);
    if (business.thumbId) await ctx.storage.delete(business.thumbId);
    await ctx.db.patch("businesses", id, { thumbId });
    return null;
  },
});

export const verifyAdmin = mutation({
  args: adminPasswordArg,
  handler: async (_ctx, { adminPassword }) => isAdminPassword(adminPassword),
});

export const generateUploadUrl = mutation({
  args: adminPasswordArg,
  handler: async (ctx, { adminPassword }) => {
    requireAdmin(adminPassword);
    return await ctx.storage.generateUploadUrl();
  },
});

export const create = mutation({
  args: { ...adminPasswordArg, ...businessFields },
  handler: async (ctx, { adminPassword, ...args }) => {
    requireAdmin(adminPassword);
    await validate(ctx, args);
    return await ctx.db.insert("businesses", {
      ...args,
      draft: false,
      ownerTokenIdentifier: ADMIN_OWNER,
      updatedAt: new Date().toISOString(),
    });
  },
});

export const update = mutation({
  args: { id: v.id("businesses"), ...adminPasswordArg, ...businessFields },
  handler: async (ctx, { id, adminPassword, ...fields }) => {
    requireAdmin(adminPassword);
    const business = await ctx.db.get("businesses", id);
    if (!business) throw new ConvexError({ code: "NOT_FOUND", message: "No encontrado" });
    await validate(ctx, fields);
    // Delete photos that were replaced so storage doesn't accumulate orphans.
    await deleteReplacedPhotos(ctx, business, fields);
    // Saving with full validation publishes a draft. Explicit thumbId so a removed one is cleared.
    await ctx.db.patch("businesses", id, {
      ...fields,
      thumbId: fields.thumbId,
      draft: false,
      updatedAt: new Date().toISOString(),
    });
    return null;
  },
});

// Saves partial progress without the required-field checks. Creates or updates.
export const saveDraft = mutation({
  args: { id: v.optional(v.id("businesses")), ...adminPasswordArg, ...businessFields },
  handler: async (ctx, { id, adminPassword, ...fields }) => {
    requireAdmin(adminPassword);
    await validateDraft(ctx, fields);
    if (!id) {
      return await ctx.db.insert("businesses", {
        ...fields,
        draft: true,
        ownerTokenIdentifier: ADMIN_OWNER,
        updatedAt: new Date().toISOString(),
      });
    }
    const business = await requireBusiness(ctx, id);
    await deleteReplacedPhotos(ctx, business, fields);
    // patch with undefined removes a cleared pin / thumbnail.
    await ctx.db.patch("businesses", id, {
      ...fields,
      location: fields.location,
      thumbId: fields.thumbId,
      draft: true,
      updatedAt: new Date().toISOString(),
    });
    return id;
  },
});

export const remove = mutation({
  args: { id: v.id("businesses"), ...adminPasswordArg },
  handler: async (ctx, { id, adminPassword }): Promise<null> => {
    requireAdmin(adminPassword);
    const business = await ctx.db.get("businesses", id);
    if (!business) throw new ConvexError({ code: "NOT_FOUND", message: "No encontrado" });
    await Promise.all([...business.photoIds, ...(business.thumbId ? [business.thumbId] : [])].map((p) => ctx.storage.delete(p)));
    const stats = await getStats(ctx, id);
    if (stats) await ctx.db.delete("businessStats", stats._id);
    for (const reported of [false, true]) {
      const reviews = await ctx.db
        .query("reviews")
        .withIndex("by_business_and_reported", (q) => q.eq("businessId", id).eq("reported", reported))
        .take(500);
      await Promise.all(reviews.map((r) => ctx.db.delete("reviews", r._id)));
    }
    await ctx.scheduler.runAfter(0, internal.likes.deleteForBusiness, { businessId: id });
    await ctx.scheduler.runAfter(0, internal.route.deleteForBusiness, { businessId: id });
    await ctx.db.delete("businesses", id);
    return null;
  },
});

// One business per subcategory, ordered by star rating and then by visits.
export const featuredByCategory = query({
  args: {},
  handler: async (ctx) => {
    const catalog = await loadCatalog(ctx);
    const pools = await Promise.all(
      catalog.map((c) =>
        ctx.db
          .query("businesses")
          .withIndex("by_category", (q) => q.eq("category", c.slug))
          .order("desc")
          .take(40),
      ),
    );
    const visible = pools.flat().filter(isVisible);
    const stats = await Promise.all(visible.map((b) => getStats(ctx, b._id)));
    const metrics = new Map(
      visible.map((b, i) => {
        const s = stats[i];
        const ratingCount = s?.ratingCount ?? 0;
        return [
          b._id,
          {
            avgRating: ratingCount > 0 ? (s?.ratingSum ?? 0) / ratingCount : 0,
            ratingCount,
            views: s?.profileViews ?? 0,
          },
        ];
      }),
    );
    const winners = pickFeatured(visible, catalog, (b) => metrics.get(b._id) ?? { avgRating: 0, ratingCount: 0, views: 0 });
    return await Promise.all(winners.map((b) => publicView(ctx, b)));
  },
});

export const listByCategory = query({
  args: { category: v.string() },
  handler: async (ctx, { category }) => {
    const businesses = await ctx.db
      .query("businesses")
      .withIndex("by_category", (q) => q.eq("category", category))
      .order("desc")
      .take(200);
    return await Promise.all(businesses.filter(isVisible).map((b) => publicView(ctx, b)));
  },
});

export const listByLocality = query({
  args: { locality: v.string() },
  handler: async (ctx, { locality }) => {
    const businesses = await ctx.db
      .query("businesses")
      .withIndex("by_locality", (q) => q.eq("locality", locality))
      .order("desc")
      .take(200);
    return await Promise.all(businesses.filter(isVisible).map((b) => publicView(ctx, b)));
  },
});

// Footer coverage: published businesses (attractions included) and how many
// distinct localities have at least one. Each locality is a separate indexed read.
export const coverage = query({
  args: {},
  handler: async (ctx) => {
    const { localities } = await loadOptions(ctx);
    const counts = await Promise.all(
      localities.map(async (locality) => {
        const rows = await ctx.db
          .query("businesses")
          .withIndex("by_locality", (q) => q.eq("locality", locality))
          .take(500);
        return rows.filter(isVisible).length;
      }),
    );
    return {
      businesses: counts.reduce((sum, n) => sum + n, 0),
      localities: counts.filter((n) => n > 0).length,
    };
  },
});

// Every published business in one go. Fetched once per session (not subscribed)
// and saved on the device so the guide keeps working without signal.
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const businesses = await ctx.db.query("businesses").order("desc").take(300);
    return await Promise.all(businesses.filter(isVisible).map((b) => publicView(ctx, b)));
  },
});

export const get = query({
  args: { id: v.id("businesses") },
  handler: async (ctx, { id }) => {
    const business = await ctx.db.get("businesses", id);
    if (!business || !isVisible(business)) return null;
    return await publicView(ctx, business);
  },
});

// Admin and entrepreneur activity must not inflate the metrics: signed-in owners of a
// business, or holders of a released entrepreneur email, are skipped.
async function isStaffUser(ctx: MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return false;
  const owns = await ctx.db
    .query("businesses")
    .withIndex("by_owner", (q) => q.eq("ownerTokenIdentifier", identity.tokenIdentifier))
    .first();
  if (owns) return true;
  const email = identity.email?.trim().toLowerCase();
  if (!email) return false;
  const released = await ctx.db
    .query("entrepreneurEmails")
    .withIndex("by_email", (q) => q.eq("email", email))
    .first();
  return released !== null;
}

// Counts a click on the card or a contact button (affiliate module). Public on purpose.
export const recordVisit = mutation({
  args: { id: v.id("businesses") },
  handler: async (ctx, { id }) => {
    const business = await ctx.db.get("businesses", id);
    if (!business || (await isStaffUser(ctx))) return null;
    await bumpStats(ctx, id, { visits: 1 });
    return null;
  },
});

// Counts one opening of the detail page. Shown publicly as "Este perfil ha sido visto X veces".
export const recordProfileView = mutation({
  args: { id: v.id("businesses") },
  handler: async (ctx, { id }) => {
    const business = await ctx.db.get("businesses", id);
    if (!business || (await isStaffUser(ctx))) return null;
    await bumpStats(ctx, id, { profileViews: 1 });
    return null;
  },
});

// Admin sees every business in the app.
export const listAll = query({
  args: adminPasswordArg,
  handler: async (ctx, { adminPassword }) => {
    requireAdmin(adminPassword);
    const businesses = await ctx.db.query("businesses").order("desc").take(300);
    return await Promise.all(businesses.map((b) => withPhotoUrls(ctx, b)));
  },
});
