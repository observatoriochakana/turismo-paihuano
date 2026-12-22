import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const productValidator = v.object({
  name: v.string(),
  // Optional: some products have no fixed price.
  price: v.optional(v.number()),
  // Only used by "Qué hacer" businesses (e.g. "2 horas").
  duration: v.optional(v.string()),
});

export const locationValidator = v.object({ lat: v.number(), lng: v.number() });

export const translationStatusValidator = v.union(v.literal("pending"), v.literal("done"), v.literal("failed"));

export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.string(),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
  }).index("by_token", ["tokenIdentifier"]),

  businesses: defineTable({
    ownerTokenIdentifier: v.string(),
    name: v.string(),
    subtitle: v.string(),
    photoIds: v.array(v.id("_storage")),
    // Small compressed copy of the main photo, used on cards and cached for offline use.
    thumbId: v.optional(v.id("_storage")),
    description: v.string(),
    languages: v.array(v.string()),
    category: v.string(),
    subcategory: v.string(),
    products: v.array(productValidator),
    summerHours: v.string(),
    winterHours: v.string(),
    // Contact fields may be empty strings; empty ones are hidden on the public page.
    phone: v.optional(v.string()),
    whatsapp: v.string(),
    email: v.string(),
    website: v.string(),
    instagram: v.optional(v.string()),
    // Social handles only (no domain); the public page builds the full link.
    facebook: v.optional(v.string()),
    tiktok: v.optional(v.string()),
    youtube: v.optional(v.string()),
    // Legacy free-text address; new records use the map pin in `location`.
    address: v.optional(v.string()),
    location: v.optional(locationValidator),
    // Sector of the commune (see LOCALITIES). Empty string only on drafts.
    locality: v.string(),
    // Admin moderation flags. Optional so existing records stay valid.
    hidden: v.optional(v.boolean()),
    verified: v.optional(v.boolean()),
    // Drafts are incomplete records only the admin sees until published.
    draft: v.optional(v.boolean()),
    // ISO 8601 UTC time of the last admin save; shown as "Última actualización" and
    // used as Schema.org dateModified. Missing on older records (falls back to creation).
    updatedAt: v.optional(v.string()),
  })
    .index("by_owner", ["ownerTokenIdentifier"])
    .index("by_category", ["category"])
    .index("by_category_and_subcategory", ["category", "subcategory"])
    .index("by_locality", ["locality"]),

  // Main categories managed from "Mi panel". `slug` is what businesses store in
  // `category` and what the public URL uses; it never changes, so renaming the
  // label needs no business updates. Display order is `order` once the admin
  // reorders; before that, creation order (with Asociación last).
  // `label` and `description` are the Spanish base; the En/Fr fields are filled by
  // an AI translation scheduled after every Spanish edit (see categoryTranslations.ts).
  categories: defineTable({
    slug: v.string(),
    label: v.string(),
    order: v.optional(v.number()),
    labelEn: v.optional(v.string()),
    labelFr: v.optional(v.string()),
    description: v.optional(v.string()),
    descriptionEn: v.optional(v.string()),
    descriptionFr: v.optional(v.string()),
    // Grows on each Spanish edit so an outdated translation job is discarded.
    revision: v.optional(v.number()),
    translation: v.optional(translationStatusValidator),
  }).index("by_slug", ["slug"]),

  // Children of a category. Businesses store the subcategory `name` (Spanish), so a
  // rename also updates the businesses that use it.
  subcategories: defineTable({
    categoryId: v.id("categories"),
    name: v.string(),
    // Position within its category; rows without it follow in creation order.
    order: v.optional(v.number()),
    nameEn: v.optional(v.string()),
    nameFr: v.optional(v.string()),
    revision: v.optional(v.number()),
    translation: v.optional(translationStatusValidator),
  }).index("by_categoryId", ["categoryId"]),

  // Admin-managed idiomas and localidades. Businesses store the `name`, so a name
  // in use cannot be deleted. Display order is creation order.
  catalogOptions: defineTable({
    kind: v.union(v.literal("language"), v.literal("locality")),
    name: v.string(),
  }).index("by_kind", ["kind"]),

  // Preguntas frecuentes. The admin writes only the Spanish fields; the English and
  // French ones are filled by an AI translation scheduled after every save.
  // `revision` grows on each Spanish edit so a slow, outdated translation is discarded.
  faqs: defineTable({
    questionEs: v.string(),
    answerEs: v.string(),
    questionEn: v.optional(v.string()),
    answerEn: v.optional(v.string()),
    questionFr: v.optional(v.string()),
    answerFr: v.optional(v.string()),
    order: v.number(),
    revision: v.number(),
    translation: v.union(v.literal("pending"), v.literal("done"), v.literal("failed")),
  }).index("by_order", ["order"]),

  // Configuración SEO global: a single row (key "global") with the browser title,
  // Google description and keywords for each language. Empty fields fall back to
  // the defaults in index.html.
  seoSettings: defineTable({
    key: v.string(),
    metaTitleEs: v.string(),
    metaTitleEn: v.string(),
    metaTitleFr: v.string(),
    metaDescriptionEs: v.string(),
    metaDescriptionEn: v.string(),
    metaDescriptionFr: v.string(),
    keywordsEs: v.string(),
    keywordsEn: v.string(),
    keywordsFr: v.string(),
    // The admin writes Spanish only; En/Fr come from an AI translation. `revision`
    // grows on each Spanish edit so an outdated translation job is discarded.
    revision: v.optional(v.number()),
    translation: v.optional(translationStatusValidator),
  }).index("by_key", ["key"]),

  // Editable hero texts of the home page ("Descubre…" and "Alojamiento…"). Spanish is
  // written by the admin; En/Fr are AI translations guarded by `revision`. Empty = default copy.
  homeTexts: defineTable({
    key: v.string(),
    titleEs: v.string(),
    titleEn: v.string(),
    titleFr: v.string(),
    subtitleEs: v.string(),
    subtitleEn: v.string(),
    subtitleFr: v.string(),
    revision: v.number(),
    translation: translationStatusValidator,
  }).index("by_key", ["key"]),

  // Meta Title for one category (key = slug) or locality (key = name), used in the
  // browser tab while a visitor browses it. Spanish typed by the admin, En/Fr by AI.
  seoTitles: defineTable({
    kind: v.union(v.literal("category"), v.literal("locality")),
    key: v.string(),
    titleEs: v.string(),
    titleEn: v.optional(v.string()),
    titleFr: v.optional(v.string()),
    revision: v.number(),
    translation: translationStatusValidator,
  }).index("by_kind_and_key", ["kind", "key"]),

  // High-churn counters kept apart from the business profile document.
  businessStats: defineTable({
    businessId: v.id("businesses"),
    visits: v.number(),
    ratingSum: v.number(),
    ratingCount: v.number(),
    // Public "profile viewed" counter, separate from the affiliate `visits` counter.
    profileViews: v.optional(v.number()),
  }).index("by_business", ["businessId"]),

  // "Me gusta" given by a signed-in user. `target` is "business" for the whole
  // emprendimiento or the storage id of one of its photos.
  likes: defineTable({
    businessId: v.id("businesses"),
    target: v.string(),
    tokenIdentifier: v.string(), // Account tokenIdentifier, or "email:<address>" for email-unlocked visitors.
  })
    .index("by_user_and_business_and_target", ["tokenIdentifier", "businessId", "target"])
    .index("by_business", ["businessId"]),

  // Running totals per business/photo, kept in sync by likes.toggle.
  likeCounts: defineTable({
    businessId: v.id("businesses"),
    target: v.string(),
    count: v.number(),
  }).index("by_business_and_target", ["businessId", "target"]),

  // "Mi recorrido": businesses a signed-in user saved to plan their trip (max 100).
  routeItems: defineTable({
    tokenIdentifier: v.string(),
    businessId: v.id("businesses"),
    addedAt: v.string(),
  })
    .index("by_user_and_business", ["tokenIdentifier", "businessId"])
    .index("by_business", ["businessId"]),

  // App-wide counters (single row per key, e.g. "global").
  siteStats: defineTable({
    key: v.string(),
    visits: v.number(),
  }).index("by_key", ["key"]),

  // "Asistente del Valle" messages per visitor (account or unlock email) per UTC day,
  // to cap AI spending.
  assistantUsage: defineTable({
    owner: v.string(),
    day: v.string(),
    count: v.number(),
  }).index("by_owner_and_day", ["owner", "day"]),

  reviews: defineTable({
    businessId: v.id("businesses"),
    authorTokenIdentifier: v.string(),
    authorName: v.string(),
    rating: v.number(),
    text: v.string(),
    createdAt: v.string(),
    reported: v.boolean(),
  })
    .index("by_business_and_reported", ["businessId", "reported"])
    .index("by_business_and_author", ["businessId", "authorTokenIdentifier"]),

  // Public donor wall. Email stays private (admin only); no amounts stored here.
  donors: defineTable({
    name: v.string(),
    email: v.string(),
    hidden: v.boolean(),
  }).index("by_hidden", ["hidden"]),

  // Emails the admin released: signing in with one of them unlocks the full guide
  // (browsing only, never admin rights). Stored lowercase.
  entrepreneurEmails: defineTable({
    email: v.string(),
  }).index("by_email", ["email"]),

  // One row per Mercado Pago checkout started from the paywall. The id travels as the
  // preference's external_reference so the webhook can match the payment back to it.
  checkouts: defineTable({
    email: v.string(),
    status: v.union(v.literal("pending"), v.literal("approved")),
    amount: v.number(),
    mpPaymentId: v.optional(v.string()),
    createdAt: v.string(),
  }),

  // Tourists who paid for the guide. Email stored lowercase.
  subscribers: defineTable({
    email: v.string(),
    paidAt: v.string(),
    mpPaymentId: v.string(),
    amount: v.number(),
    // Distinct devices unlocked with this email (max 3, see subscriberDevices).
    deviceCount: v.number(),
  })
    .index("by_email", ["email"])
    .index("by_paidAt", ["paidAt"]),

  // Devices that unlocked the guide with a subscriber email. deviceId is a hash of
  // stable browser traits so it survives a cache wipe on the same phone.
  subscriberDevices: defineTable({
    subscriberId: v.id("subscribers"),
    deviceId: v.string(),
    addedAt: v.string(),
  }).index("by_subscriber_and_device", ["subscriberId", "deviceId"]),

  // Money received: entered manually by the admin or added by the Mercado Pago webhook.
  payments: defineTable({
    kind: v.union(v.literal("subscription"), v.literal("donation")),
    amount: v.number(),
    email: v.optional(v.string()),
    // Calendar day the money was received, YYYY-MM-DD.
    paidOn: v.string(),
    note: v.optional(v.string()),
  }).index("by_paidOn", ["paidOn"]),
});
