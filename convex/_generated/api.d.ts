/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as assistant from "../assistant.js";
import type * as businesses from "../businesses.js";
import type * as categories from "../categories.js";
import type * as categoryTranslations from "../categoryTranslations.js";
import type * as donors from "../donors.js";
import type * as entrepreneurs from "../entrepreneurs.js";
import type * as faqs from "../faqs.js";
import type * as homeTexts from "../homeTexts.js";
import type * as http from "../http.js";
import type * as lib_admin from "../lib/admin.js";
import type * as lib_assistantPrompt from "../lib/assistantPrompt.js";
import type * as lib_catalog from "../lib/catalog.js";
import type * as lib_categories from "../lib/categories.js";
import type * as lib_featured from "../lib/featured.js";
import type * as lib_likers from "../lib/likers.js";
import type * as lib_options from "../lib/options.js";
import type * as lib_rating from "../lib/rating.js";
import type * as lib_seo from "../lib/seo.js";
import type * as lib_stats from "../lib/stats.js";
import type * as lib_subscribers from "../lib/subscribers.js";
import type * as lib_translate from "../lib/translate.js";
import type * as likes from "../likes.js";
import type * as mercadopago from "../mercadopago.js";
import type * as options from "../options.js";
import type * as payments from "../payments.js";
import type * as reviews from "../reviews.js";
import type * as route from "../route.js";
import type * as seo from "../seo.js";
import type * as seoTranslations from "../seoTranslations.js";
import type * as site from "../site.js";
import type * as subscribers from "../subscribers.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  assistant: typeof assistant;
  businesses: typeof businesses;
  categories: typeof categories;
  categoryTranslations: typeof categoryTranslations;
  donors: typeof donors;
  entrepreneurs: typeof entrepreneurs;
  faqs: typeof faqs;
  homeTexts: typeof homeTexts;
  http: typeof http;
  "lib/admin": typeof lib_admin;
  "lib/assistantPrompt": typeof lib_assistantPrompt;
  "lib/catalog": typeof lib_catalog;
  "lib/categories": typeof lib_categories;
  "lib/featured": typeof lib_featured;
  "lib/likers": typeof lib_likers;
  "lib/options": typeof lib_options;
  "lib/rating": typeof lib_rating;
  "lib/seo": typeof lib_seo;
  "lib/stats": typeof lib_stats;
  "lib/subscribers": typeof lib_subscribers;
  "lib/translate": typeof lib_translate;
  likes: typeof likes;
  mercadopago: typeof mercadopago;
  options: typeof options;
  payments: typeof payments;
  reviews: typeof reviews;
  route: typeof route;
  seo: typeof seo;
  seoTranslations: typeof seoTranslations;
  site: typeof site;
  subscribers: typeof subscribers;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
