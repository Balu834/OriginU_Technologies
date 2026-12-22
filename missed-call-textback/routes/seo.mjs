/**
 * GET the search landing pages, /robots.txt and /sitemap.xml.
 *
 * Public and static like the legal pages: no session, no store. Prices
 * come from the same billing source as the homepage.
 */
import { SEO_PAGES } from "../lib/seoContent.mjs";
import { seoPage, robotsTxt, sitemapXml } from "../lib/seoPages.mjs";
import { voicePage, VOICE_HOST, VOICE_PAGE_PATH } from "../lib/voicePage.mjs";
import { PUBLIC_PAGE_CACHE } from "../lib/landing.mjs";
import { withAnalytics } from "../lib/analytics.mjs";
import { handleLanding, landingPlans } from "./dashboard.mjs";
import { chatLink } from "./chat.mjs";

/** True when the request came in on CallNext's own address. */
const onVoiceHost = (ctx) => String(ctx?.headers?.host ?? "").toLowerCase().split(":")[0] === VOICE_HOST;

export const handleRobots = (ctx) => ({ status: 200, rawText: robotsTxt({ voice: onVoiceHost(ctx) }) });

export const handleSitemap = (ctx) => ({
  status: 200, rawText: sitemapXml({ voice: onVoiceHost(ctx) }), contentType: "application/xml; charset=utf-8",
});

/** GET /: the MissedCall home page, or the CallNext page on CallNext's own address. */
export const handleHome = (ctx, deps) => (onVoiceHost(ctx) ? handleVoicePage(ctx, deps) : handleLanding(ctx, deps));

/**
 * Any page in SEO_PAGES. Each path is still written out in the router's
 * table (and in vercel.json), so test/routeParity.test.mjs can see it.
 */
export function handleSeoPage(ctx, deps) {
  const page = SEO_PAGES.find((p) => p.path === ctx.pathname);
  if (!page) return null;
  return {
    status: 200,
    html: withAnalytics(seoPage(page, { plans: landingPlans(), chat: Boolean(chatLink(deps?.config)) }), deps?.config),
    headers: { "Cache-Control": PUBLIC_PAGE_CACHE },
  };
}

/** GET /ai-lead-caller: the CallNext product page, with its own prices. */
export function handleVoicePage(ctx, deps) {
  return {
    status: 200,
    html: withAnalytics(voicePage({ home: onVoiceHost(ctx) ? "/" : VOICE_PAGE_PATH }), deps?.config),
    headers: { "Cache-Control": PUBLIC_PAGE_CACHE },
  };
}
