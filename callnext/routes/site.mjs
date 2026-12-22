/**
 * The public pages: the home page, the search pages, Privacy, Terms, the
 * "chat with us" link, and the two files search engines read.
 */
import { voicePage, VOICE_URL } from "../lib/landingPage.mjs";
import { SEARCH_PAGES, MORE_PAGES, searchPage } from "../lib/searchPages.mjs";
import { privacyPage, termsPage } from "../lib/legalPages.mjs";
import { withAnalytics } from "../lib/analytics.mjs";
import { contactLink } from "../lib/support.mjs";
import { log } from "../lib/logger.mjs";

/** Fresh for the browser, kept a day at Vercel's edge: these pages are the same for everyone. */
const PUBLIC_PAGE_CACHE = "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800";
const publicPage = (html) => ({ status: 200, headers: { "Cache-Control": PUBLIC_PAGE_CACHE }, html });

export const handleHome = (ctx, deps) => publicPage(withAnalytics(voicePage({ more: MORE_PAGES }), deps.config));

/** The addresses of the search pages, for the router. */
export const SEARCH_PAGE_PATHS = SEARCH_PAGES.map((page) => page.path);

/** A search page. The router only sends its own addresses here, so the page is always found. */
export function handleSearchPage(ctx, deps) {
  const page = SEARCH_PAGES.find((p) => p.path === ctx.pathname);
  return publicPage(withAnalytics(searchPage(page), deps.config));
}
export const handlePrivacy = (ctx, deps) => publicPage(privacyPage({ supportEmail: deps.config.SUPPORT_EMAIL }));
export const handleTerms = (ctx, deps) => publicPage(termsPage({ supportEmail: deps.config.SUPPORT_EMAIL }));

const CHAT_SOURCES = new Set(["voice", "dashboard", "facebook", "instagram", "linkedin", "email", "x", "youtube", "qr", "search"]);

/** GET /chat?from=...: opens a WhatsApp chat with us. `from` is logged, so the logs show where chats come from. */
export function handleChat(ctx, deps) {
  const raw = String(ctx.query?.get("from") ?? "").trim().toLowerCase();
  log("chat_link_opened", { from: CHAT_SOURCES.has(raw) ? raw : "other" });
  // no-store: every click reaches the server, so every click is counted.
  return { status: 302, headers: { Location: contactLink(deps.config), "Cache-Control": "no-store" }, body: {} };
}

export function handleRobots() {
  const lines = [
    "User-agent: *",
    ...["/dashboard", "/call", "/login", "/signup", "/onboarding", "/auth/", "/chat", "/forgot-password", "/reset-password", "/webhook"]
      .map((path) => `Disallow: ${path}`),
    "",
    `Sitemap: ${VOICE_URL}/sitemap.xml`,
    "",
  ];
  return { status: 200, headers: { "Cache-Control": PUBLIC_PAGE_CACHE }, rawText: lines.join("\n") };
}

export function handleSitemap() {
  return {
    status: 200,
    headers: { "Cache-Control": PUBLIC_PAGE_CACHE },
    contentType: "application/xml; charset=utf-8",
    rawText: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${VOICE_URL}/</loc></url>
${SEARCH_PAGE_PATHS.map((path) => `  <url><loc>${VOICE_URL}${path}</loc></url>`).join("\n")}
</urlset>
`,
  };
}

export const handleHealth = () => ({ status: 200, body: { ok: true } });
