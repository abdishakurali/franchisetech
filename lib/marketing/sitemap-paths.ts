import { HELP_ARTICLES } from "@/lib/help/articles";
import { comparisonPages, COMPARE_HUB_PATH } from "@/lib/marketing/comparisons";
import {
  featurePages,
  industryPages,
  publicPaths,
  resourcePages,
} from "@/lib/marketing/seo";
import { blogPosts } from "@/lib/marketing/blog";
import { ODOO_GUIDES } from "@/lib/marketing/odoo-guides";
import { PRIMARY_INDUSTRY_SLUGS } from "@/lib/marketing/industry-verticals";
import { ANSWER_PAGES, ANSWERS_HUB_PATH, answerPath } from "@/lib/marketing/ai-answers";

export type SitemapPathEntry = {
  path: string;
  priority: number;
  changeFrequency: "weekly" | "monthly" | "yearly";
  /** Known publish date (blog posts); other pages have no reliable date. */
  lastModified?: string;
};

const PRIORITY: Record<string, number> = {
  "/": 1,
  "/pricing": 0.9,
  "/contact": 0.9,
  "/demo": 0.9,
  "/clienti/dolce-nera": 0.8,
  "/signup": 0.5,
  "/login": 0.3,
};

function priorityFor(path: string): number {
  if (path in PRIORITY) return PRIORITY[path];
  if (path === ANSWERS_HUB_PATH) return 0.85;
  if (path.startsWith(`${ANSWERS_HUB_PATH}/`)) return 0.8;
  if (path === "/help/romania-fiscalnet") return 0.8;
  if (path.startsWith("/compare/")) return 0.75;
  if (path === COMPARE_HUB_PATH) return 0.8;
  if (path.startsWith("/industries/romania")) return 0.85;
  if (PRIMARY_INDUSTRY_SLUGS.some((slug) => path === `/industries/${slug}`)) return 0.85;
  if (path.startsWith("/resources/")) return 0.7;
  if (path.startsWith("/features/")) return 0.75;
  if (path.startsWith("/help/")) return 0.65;
  if (path === "/blog") return 0.7;
  if (path.startsWith("/blog/")) return 0.6;
  return 0.6;
}

function frequencyFor(path: string): SitemapPathEntry["changeFrequency"] {
  if (path === "/" || path === "/pricing") return "weekly";
  if (path.startsWith("/legal") || path === "/privacy" || path === "/terms" || path === "/cookies" || path === "/imprint") return "yearly";
  return "monthly";
}

/** All indexable marketing paths (without locale query). */
export function allSitemapPaths(): SitemapPathEntry[] {
  const paths = new Set<string>([
    ...publicPaths,
    COMPARE_HUB_PATH,
    "/help",
    "/signup",
    "/blog",
    "/odoo",
    "/odoo/ro",
    "/odoo/demos",
    ...ODOO_GUIDES.map((guide) => `/odoo/guides/${guide.slug}`),
    "/cookies",
    "/imprint",
    ...HELP_ARTICLES.map((a) => `/help/${a.slug}`),
    "/help/romania-fiscalnet",
    "/help/romania-efactura",
    ANSWERS_HUB_PATH,
    ...ANSWER_PAGES.map((p) => answerPath(p.slug)),
    ...blogPosts.map((post) => `/blog/${post.slug}`),
  ]);

  const blogDates = new Map(blogPosts.map((post) => [`/blog/${post.slug}`, post.publishedAt]));

  return [...paths]
    .sort((a, b) => a.localeCompare(b))
    .map((path) => ({
      path,
      priority: priorityFor(path),
      changeFrequency: frequencyFor(path),
      ...(blogDates.has(path) ? { lastModified: blogDates.get(path) } : {}),
    }));
}

export const sitemapStats = {
  features: featurePages.length,
  industries: industryPages.length,
  comparisons: comparisonPages.length,
  resources: resourcePages.length,
  helpArticles: HELP_ARTICLES.length,
};
