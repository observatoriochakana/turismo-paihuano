import { useEffect } from "react";
import { useQuery } from "convex/react";
import { useTranslation } from "react-i18next";
import { matchPath, useLocation } from "react-router-dom";
import { api } from "@/convex/_generated/api.js";
import { isSupportedLocale, SUPPORTED_LOCALES_ARRAY, type SupportedLocale } from "@/i18n.ts";
import { useSelectedLocality } from "@/lib/locality-selection.ts";
import { usePageMetaStore } from "@/lib/page-meta.ts";
import { SITE_NAME } from "@/lib/structured-data.ts";

type LangText = { es: string; en: string; fr: string };

const OG_LOCALES: Record<SupportedLocale, string> = { es: "es_CL", en: "en_US", fr: "fr_FR" };

// Defaults written in index.html, used while the settings load or when a field is empty.
function readDefault(selector: string, attr = "content") {
  return typeof document !== "undefined" ? (document.querySelector(selector)?.getAttribute(attr) ?? "") : "";
}
const DEFAULTS = {
  title: typeof document !== "undefined" ? document.title : "",
  description: readDefault('meta[name="description"]'),
  image: readDefault('meta[property="og:image"]'),
};

// Active language, falling back to Spanish while a translation is missing.
function inLang(text: LangText | undefined, lng: SupportedLocale): string {
  return text ? text[lng] || text.es : "";
}

// Updates (or creates) a <meta> tag in <head>; removes it when empty.
function setMeta(attr: "name" | "property", key: string, content: string) {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!content) {
    tag?.remove();
    return;
  }
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.content = content;
}

// Canonical and hreflang <link>s are owned entirely by this component (data-seo marker).
function setLinks(canonical: string, alternates: { lang: string; href: string }[]) {
  document.head.querySelectorAll("link[data-seo]").forEach((l) => l.remove());
  const add = (rel: string, href: string, hreflang?: string) => {
    const link = document.createElement("link");
    link.rel = rel;
    link.href = href;
    if (hreflang) link.hreflang = hreflang;
    link.dataset.seo = "";
    document.head.appendChild(link);
  };
  add("canonical", canonical);
  for (const a of alternates) add("alternate", a.href, a.lang);
}

function setJsonLd(blocks: Record<string, unknown>[]) {
  document.head.querySelectorAll("script[data-seo-ld]").forEach((s) => s.remove());
  for (const block of blocks) {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.dataset.seoLd = "";
    script.textContent = JSON.stringify(block);
    document.head.appendChild(script);
  }
}

// Writes everything search engines and social networks read from <head>.
// Title priority: the page's own (eg a business), the category being browsed, the
// selected locality, then the admin's global title. Reacts to language, page and filter changes.
export default function SeoHead() {
  const seo = useQuery(api.seo.get);
  const page = usePageMetaStore();
  const { i18n } = useTranslation();
  const { pathname } = useLocation();
  const [locality] = useSelectedLocality();
  const lng: SupportedLocale = isSupportedLocale(i18n.language) ? i18n.language : "es";

  const categorySlug = matchPath("/:lng/categoria/:id", pathname)?.params.id;
  const isHome = matchPath("/:lng", pathname) !== null;
  const titleFor = (kind: "category" | "locality", key: string | null | undefined) =>
    key ? inLang(seo?.titles.find((t) => t.kind === kind && t.key === key)?.title, lng) : "";

  // The locality filter only applies on the home and category pages.
  const localityTitle = isHome || categorySlug ? titleFor("locality", locality) : "";
  const globalTitle = inLang(seo?.title, lng) || DEFAULTS.title;
  const title = page.title || titleFor("category", categorySlug) || localityTitle || globalTitle;
  const description = page.description || inLang(seo?.description, lng) || DEFAULTS.description;
  const keywords = inLang(seo?.keywords, lng);
  const image = page.image || DEFAULTS.image;
  const type = page.type ?? "website";
  const jsonLd = page.jsonLd;

  // Syncing with the document head is an external system, so an effect is the right tool.
  useEffect(() => {
    const origin = window.location.origin;
    // Path without the language prefix, to build the same page in every language.
    const rest = pathname.replace(/^\/[a-z]{2}(?=\/|$)/, "");
    const url = `${origin}/${lng}${rest}`;

    document.title = title;
    setMeta("name", "description", description);
    setMeta("name", "keywords", keywords);
    setMeta("property", "og:site_name", SITE_NAME);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", description);
    setMeta("property", "og:url", url);
    setMeta("property", "og:type", type);
    setMeta("property", "og:image", image);
    setMeta("property", "og:image:alt", title);
    setMeta("property", "og:locale", OG_LOCALES[lng]);
    setMeta("property", "og:updated_time", page.modified ?? "");
    setMeta("property", "article:modified_time", page.modified ?? "");
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", title);
    setMeta("name", "twitter:description", description);
    setMeta("name", "twitter:image", image);
    setLinks(url, [
      ...SUPPORTED_LOCALES_ARRAY.map((l) => ({ lang: l, href: `${origin}/${l}${rest}` })),
      { lang: "x-default", href: `${origin}/es${rest}` },
    ]);
    setJsonLd(jsonLd ?? []);
  }, [title, description, keywords, image, type, page.modified, jsonLd, pathname, lng]);

  return null;
}
