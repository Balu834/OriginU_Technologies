/**
 * Draws the search landing pages (content in lib/seoContent.mjs), plus
 * robots.txt and sitemap.xml.
 *
 * The pages reuse the homepage's styles so a visitor arriving from Google
 * lands on something that looks like the rest of the site.
 */
import { escapeHtml } from "./views.mjs";
import { STYLES, FONT_LINKS, OG_IMAGE_TAGS, ICON_LINK, icon, jsonLd, faqData } from "./landing.mjs";
import { SEO_PAGES, SITE_URL } from "./seoContent.mjs";
import { VOICE_URL } from "./voicePage.mjs";

const EXTRA_STYLES = `
  .seo-hero { padding-top:64px; padding-bottom:40px; }
  .seo-hero h1 { font-size:clamp(30px,4vw,44px); max-width:22ch; }
  .seo-hero .lede { margin-top:18px; max-width:60ch; }
  .prose { max-width:760px; }
  .prose section { padding:28px 0; border-top:1px solid var(--line); }
  .prose h2 { font-size:clamp(22px,2.4vw,28px); margin-bottom:12px; }
  .prose section > p { color:var(--muted); line-height:1.65; margin:10px 0 0; }
  .prose ul, .prose ol { color:var(--muted); line-height:1.65; margin:10px 0 0; padding-left:22px; }
  .prose li { margin:6px 0; }
  .prose ol li strong { color:var(--ink, inherit); }
  .prose .chat { max-width:420px; margin-top:14px; }
  .related { display:flex; flex-direction:column; gap:8px; margin-top:12px; }
`;

/** Prices and limits from lib/billing.mjs, put into a page's text. */
function fill(text, plans) {
  const free = plans?.FREE ?? { leads: 25, trialDays: 30 };
  const pro = plans?.PRO ?? { price: "₹299 / month", leads: 500 };
  const firstPeriod = !free.trialDays || free.trialDays === 30 ? "your first month" : `your first ${free.trialDays} days`;
  return String(text)
    .replaceAll("{FIRST_PERIOD}", firstPeriod)
    .replaceAll("{FREE_LEADS}", String(free.leads))
    .replaceAll("{PRO_PRICE}", String(pro.price))
    .replaceAll("{PRO_LEADS}", String(pro.leads));
}

function sectionHtml(sec, f) {
  const parts = [`<h2>${escapeHtml(f(sec.h2))}</h2>`];
  if (sec.steps) {
    parts.push(`<ol>${sec.steps.map(([t, b]) => `<li><strong>${escapeHtml(f(t))}.</strong> ${escapeHtml(f(b))}</li>`).join("")}</ol>`);
  }
  if (sec.chat) {
    parts.push(`<div class="chat" role="img" aria-label="Example WhatsApp conversation">${sec.chat
      .map(([who, text]) => `<div class="bub ${who}">${escapeHtml(f(text))}</div>`).join("")}</div>`);
  }
  for (const p of sec.paras ?? []) parts.push(`<p>${escapeHtml(f(p))}</p>`);
  if (sec.list) parts.push(`<ul>${sec.list.map((li) => `<li>${escapeHtml(f(li))}</li>`).join("")}</ul>`);
  return `<section>${parts.join("\n")}</section>`;
}

/**
 * @param page   One entry of SEO_PAGES.
 * @param plans  Same shape handleLanding builds, so prices come from billing.
 * @param chat   True when a support WhatsApp number is configured.
 */
export function seoPage(page, { plans = null, chat = false } = {}) {
  const f = (t) => fill(t, plans);
  const url = `${SITE_URL}${page.path}`;
  const faqs = page.faqs.map(([q, a]) => [f(q), f(a)]);
  const free = plans?.FREE ?? { trialDays: 30 };
  const freeCta = `Get MissedCall Free for ${!free.trialDays || free.trialDays === 30 ? "1 Month" : `${free.trialDays} Days`}`;
  const others = SEO_PAGES.filter((p) => p.path !== page.path);

  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${escapeHtml(f(page.title))}</title>
<meta name="description" content="${escapeHtml(f(page.description))}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${escapeHtml(f(page.title))}">
<meta property="og:description" content="${escapeHtml(f(page.description))}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="MissedCall">
${OG_IMAGE_TAGS}
${ICON_LINK}
<script type="application/ld+json">${jsonLd({ "@context": "https://schema.org", ...faqData(faqs) })}</script>
${FONT_LINKS}
<style>${STYLES}${EXTRA_STYLES}</style>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header>
  <div class="wrap bar">
    <a class="brand" href="/"><span class="mark" aria-hidden="true">${icon.logo}</span> MissedCall</a>
    <div class="actions">
      <a class="btn btn-primary" href="/signup">Start Free</a>
    </div>
  </div>
</header>
<main id="main">
  <div class="wrap seo-hero">
    <h1>${escapeHtml(f(page.h1))}</h1>
    <p class="lede">${escapeHtml(f(page.lede))}</p>
    <div class="cta-row">
      <a class="btn btn-primary btn-lg" href="/signup">${escapeHtml(freeCta)}</a>
      ${chat
        ? `<a class="btn btn-ghost btn-lg" href="/chat?from=search">Chat with us on WhatsApp</a>`
        : `<a class="btn btn-ghost btn-lg" href="/#demo">Watch the demo</a>`}
    </div>
  </div>
  <div class="wrap prose">
    ${page.sections.map((sec) => sectionHtml(sec, f)).join("\n")}
    <section id="faq">
      <h2>Questions</h2>
      ${faqs.map(([q, a]) => `<details class="faq"><summary>${escapeHtml(q)}</summary><p>${escapeHtml(a)}</p></details>`).join("")}
    </section>
    <section>
      <h2>See it work</h2>
      <p>Watch a real missed call turn into a WhatsApp lead on the <a href="/#demo">MissedCall homepage</a>, then try it free.</p>
      <div class="cta-row"><a class="btn btn-primary btn-lg" href="/signup">${escapeHtml(freeCta)}</a></div>
    </section>
    <section>
      <h2>More about MissedCall</h2>
      <nav class="related" aria-label="Related pages">
        <a href="/">MissedCall: turn missed calls into WhatsApp leads</a>
        ${others.map((p) => `<a href="${p.path}">${escapeHtml(p.nav)}</a>`).join("")}
      </nav>
    </section>
  </div>
</main>
<footer>
  <div class="wrap foot">
    <a class="brand" href="/"><span class="mark" aria-hidden="true">${icon.logo}</span> MissedCall</a>
    <nav aria-label="Footer">
      <a href="/">Home</a>
      <a href="/signup">Get Started</a>
      <a href="/privacy">Privacy</a>
      <a href="/terms">Terms</a>
    </nav>
  </div>
  <div class="wrap"><p class="fine">WhatsApp is a trademark of Meta Platforms, Inc.</p></div>
</footer>
</body></html>`;
}

/**
 * The private app paths have nothing for a search engine; everything else may be crawled.
 * `voice` is true on CallNext's own address, which has its own sitemap.
 */
export function robotsTxt({ voice = false } = {}) {
  return [
    "User-agent: *",
    "Disallow: /leads",
    "Disallow: /lead",
    "Disallow: /dashboard",
    "Disallow: /settings/",
    "Disallow: /onboarding",
    "Disallow: /billing/",
    "Disallow: /auth/",
    "Disallow: /chat",
    "Disallow: /forgot-password",
    "Disallow: /reset-password",
    "",
    `Sitemap: ${voice ? VOICE_URL : SITE_URL}/sitemap.xml`,
    "",
  ].join("\n");
}

/**
 * The public pages worth indexing: home, the search pages and the legal pages.
 * CallNext's own address lists only its home page, which is where that page lives for search engines.
 */
export function sitemapXml({ voice = false } = {}) {
  if (voice) return sitemapOf([`${VOICE_URL}/`]);
  return sitemapOf(["/", ...SEO_PAGES.map((p) => p.path), "/privacy", "/terms"].map((p) => `${SITE_URL}${p}`));
}

function sitemapOf(urls) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc></url>`).join("\n")}
</urlset>
`;
}
