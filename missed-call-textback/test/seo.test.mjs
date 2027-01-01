/**
 * The search pages, robots.txt and sitemap.xml: reachable, linked to each
 * other, and saying only what the product does.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { dispatch } from "../routes/router.mjs";
import { landingPage, SUPPORT_HOURS } from "../lib/landing.mjs";
import { seoPage } from "../lib/seoPages.mjs";
import { SEO_PAGES, SITE_URL } from "../lib/seoContent.mjs";
import { verticalFor } from "../lib/verticals.mjs";

const get = (pathname, deps = {}) =>
  dispatch({ method: "GET", pathname, headers: {}, query: new URLSearchParams() }, deps);

/** The JSON inside every ld+json block, parsed (it throws if one is not valid JSON). */
const ldBlocks = (html) =>
  [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));

test("every search page loads for anyone, with its own title, description and canonical link", async () => {
  const titles = new Set();
  for (const page of SEO_PAGES) {
    const res = await get(page.path);
    assert.equal(res?.status, 200, page.path);
    const html = String(res.html);
    const title = html.match(/<title>(.*?)<\/title>/)[1].replaceAll("&amp;", "&");
    assert.ok(title.length <= 60, `${page.path}: title is ${title.length} characters`);
    titles.add(title);
    const desc = html.match(/<meta name="description" content="([^"]*)">/)[1].replaceAll("&#39;", "'").replaceAll("&amp;", "&");
    assert.ok(desc.length <= 160, `${page.path}: description is ${desc.length} characters`);
    assert.ok(html.includes(`<link rel="canonical" href="${SITE_URL}${page.path}">`), page.path);
    assert.equal(html.match(/<h1>/g)?.length, 1, `${page.path} needs exactly one h1`);
    assert.doesNotMatch(html, /\{[A-Z_]+\}/, `${page.path} has an unfilled price token`);
  }
  assert.equal(titles.size, SEO_PAGES.length, "two pages share a title");
});

test("the home page and every search page say when a person answers, in the same words", () => {
  const promise = `<strong>A real person answers you on WhatsApp, also after you pay.</strong><br>${SUPPORT_HOURS}</p>`;
  for (const [name, html] of [["/", landingPage({ chat: true })], ...SEO_PAGES.map((p) => [p.path, seoPage(p, { chat: true })])]) {
    assert.equal(String(html).split(promise).length, 2, `${name} says it once`);
  }
  // Without a support number there is no WhatsApp chat, so nothing may promise one.
  for (const html of [landingPage({ chat: false }), ...SEO_PAGES.map((p) => seoPage(p, { chat: false }))]) {
    assert.ok(!String(html).includes("answers you on WhatsApp"));
  }
});

test("search pages take prices and limits from billing, not from their own text", async () => {
  const src = fs.readFileSync(new URL("../lib/seoContent.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(src, /₹\s?\d|\b(25|500) leads\b/, "a price or limit was typed into the page content");
  const html = String((await get("/missed-call-whatsapp-auto-reply")).html);
  assert.match(html, /free for your first month, for up to 25 leads/);
  assert.match(html, /Pro is ₹299 \/ month and covers up to 500 leads a month/);
});

test("every page's FAQ is also valid FAQPage structured data", async () => {
  for (const page of SEO_PAGES) {
    const html = String((await get(page.path)).html);
    const [ld] = ldBlocks(html);
    assert.equal(ld["@type"], "FAQPage", page.path);
    assert.equal(ld.mainEntity.length, page.faqs.length, page.path);
  }
});

test("the clinic page shows the real clinic chat, and only for businesses that get it", () => {
  const clinics = SEO_PAGES.find((p) => p.path === "/for/clinics");
  const t = JSON.parse(fs.readFileSync(new URL("../templates.json", import.meta.url), "utf8"));
  const real = t._conversation_clinic;
  const first = t.missed_call_immediate.body
    .replace("{{business_name}}", "Sample Dental Clinic").replace("{{owner_name}}", "Anitha");
  const said = clinics.sections.find((s) => s.chat).chat.filter(([who]) => who === "out").map(([, text]) => text);
  assert.deepEqual(said, [first, real.ask_day, real.ask_name, real.lead_confirmation.replace("{{1}}", "Ravi")]);
  for (const trade of clinics.sections.find((s) => s.h2 === "Built for").list) {
    assert.equal(verticalFor({ industry: trade }), "clinic", trade);
  }
});

test("the setup guide shows its pictures in their real size, and asks for a chat time first", async () => {
  const html = String(seoPage(SEO_PAGES.find((p) => p.path === "/for/clinics/setup"), { chat: true }));
  const pics = [...html.matchAll(/<img src="\/guide\/([^"]+)" width="(\d+)" height="(\d+)" alt="([^"]+)"/g)];
  assert.equal(pics.length, 4);
  for (const [, file, width, height] of pics) {
    const png = fs.readFileSync(new URL(`../guide/${file}`, import.meta.url));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [Number(width), Number(height)], file);
  }
  assert.ok(html.indexOf('href="/chat?from=search"') < html.indexOf(">Start on your own<"), "the chat is the first button");
  assert.match(html, /We never ask for them on the chat/, "it warns before anyone sends a password or a card number");
  // Without a support number there is no chat to ask in, so the usual button stands there.
  assert.ok(!seoPage(SEO_PAGES.find((p) => p.path === "/for/clinics/setup"), { chat: false }).includes('href="/chat'));
});

test("every search page has its address in vercel.json, or the live site would not find it", () => {
  const vercel = JSON.parse(fs.readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  const known = new Set((vercel.rewrites ?? []).map((r) => r.source));
  for (const page of SEO_PAGES) assert.ok(known.has(page.path), page.path);
});

test("the homepage links every search page, and each search page links the others", async () => {
  const home = landingPage();
  for (const page of SEO_PAGES) {
    assert.ok(home.includes(`href="${page.path}"`), `homepage does not link ${page.path}`);
    const html = String((await get(page.path)).html);
    for (const other of SEO_PAGES.filter((p) => p !== page)) {
      assert.ok(html.includes(`href="${other.path}"`), `${page.path} does not link ${other.path}`);
    }
  }
});

test("the homepage has a canonical link and valid structured data with the real prices", () => {
  const html = landingPage({ plans: {
    FREE: { price: "Free", leads: 25, messages: 250, trialDays: 30 },
    PRO: { price: "₹299 / month", leads: 500, messages: 5000 },
  } });
  assert.ok(html.includes(`<link rel="canonical" href="${SITE_URL}/">`));
  const title = html.match(/<title>(.*?)<\/title>/)[1].replaceAll("&amp;", "&");
  assert.equal(title, "Missed Call WhatsApp Reply for Clinics & Shops | MissedCall");
  assert.ok(title.length <= 60, `title is ${title.length} characters`);
  const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
  assert.match(desc, /clinics and shops/);
  assert.ok(desc.length <= 160, `description is ${desc.length} characters`);
  const [ld] = ldBlocks(html);
  const app = ld["@graph"].find((n) => n["@type"] === "SoftwareApplication");
  assert.deepEqual(app.offers.map((o) => o.price), ["0", "299"]);
  const faq = ld["@graph"].find((n) => n["@type"] === "FAQPage");
  const visible = html.match(/<details class="faq">/g).length;
  assert.equal(faq.mainEntity.length, visible, "structured FAQ and visible FAQ differ");
});

test("robots.txt keeps crawlers out of the app and points at the sitemap", async () => {
  const res = await get("/robots.txt");
  assert.equal(res.status, 200);
  for (const line of ["Disallow: /leads", "Disallow: /settings/", "Disallow: /dashboard", `Sitemap: ${SITE_URL}/sitemap.xml`]) {
    assert.ok(res.rawText.includes(line), line);
  }
  for (const page of SEO_PAGES) {
    assert.ok(!res.rawText.split("\n").some((l) => l.startsWith("Disallow:") && page.path.startsWith(l.slice(9).trim())),
      `robots.txt blocks ${page.path}`);
  }
});

test("sitemap.xml is XML and lists the homepage and every search page", async () => {
  const res = await get("/sitemap.xml");
  assert.equal(res.status, 200);
  assert.match(res.contentType, /^application\/xml/);
  for (const p of ["/", ...SEO_PAGES.map((x) => x.path)]) {
    assert.ok(res.rawText.includes(`<loc>${SITE_URL}${p}</loc>`), p);
  }
});

test("source files are redirected away instead of served", () => {
  const vercel = JSON.parse(fs.readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  const blocked = new Set((vercel.redirects ?? []).map((r) => r.source));
  for (const s of ["/lib/:path*", "/routes/:path*", "/scripts/:path*", "/test/:path*", "/config.mjs", "/server.mjs", "/templates.json"]) {
    assert.ok(blocked.has(s), s);
  }
});

test("the AI lead caller's old address leads to CallNext's own site, and is no longer a page here", async () => {
  const vercel = JSON.parse(fs.readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  assert.deepEqual(
    vercel.redirects.find((r) => r.source === "/ai-lead-caller"),
    { source: "/ai-lead-caller", destination: "https://callnext.originutech.in/", permanent: true },
  );
  assert.equal(await get("/ai-lead-caller"), null);
  assert.ok(!(await get("/sitemap.xml")).rawText.includes("ai-lead-caller"));
});

test("shared links get a preview picture: every page names og-image.png, and the file is a 1200x630 PNG", async () => {
  const pages = [["/", landingPage()]];
  for (const page of SEO_PAGES) pages.push([page.path, (await get(page.path)).html]);
  for (const [path, html] of pages) {
    assert.ok(html.includes(`<meta property="og:image" content="${SITE_URL}/og-image.png">`), path);
    assert.ok(html.includes(`<meta name="twitter:card" content="summary_large_image">`), path);
  }
  const png = fs.readFileSync(new URL("../og-image.png", import.meta.url));
  assert.equal(png.subarray(1, 4).toString("ascii"), "PNG");
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  assert.ok(png.length < 300 * 1024, "keep it small: WhatsApp can drop large preview images");
});

test("the search pages' hero keeps the page's side spacing, so text never touches a phone's edge", async () => {
  for (const page of SEO_PAGES) {
    const html = String((await get(page.path)).html);
    assert.match(html, /<div class="wrap seo-hero">/, page.path);
    // A `padding` shorthand on .seo-hero would reset the 24px sides that .wrap gives it.
    assert.doesNotMatch(html, /\.seo-hero\s*\{[^}]*padding\s*:/, page.path);
  }
});

test("the browser tab gets an icon: public pages link favicon.svg, and /favicon.ico leads to it", async () => {
  const pages = [["/", landingPage()]];
  for (const page of SEO_PAGES) pages.push([page.path, (await get(page.path)).html]);
  for (const [path, html] of pages) {
    assert.ok(html.includes(`<link rel="icon" href="/favicon.svg" type="image/svg+xml">`), path);
  }
  const svg = fs.readFileSync(new URL("../favicon.svg", import.meta.url), "utf8");
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  const vercel = JSON.parse(fs.readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  assert.ok(vercel.redirects.some((r) => r.source === "/favicon.ico" && r.destination === "/favicon.svg"));
});

test("the home page and search pages may be kept by the CDN, but a referral link never is", async () => {
  const cached = "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800";
  for (const path of ["/", ...SEO_PAGES.map((p) => p.path)]) {
    const res = await get(path);
    assert.equal(res.headers?.["Cache-Control"], cached, path);
    assert.equal(res.headers?.["Set-Cookie"], undefined, path);
  }
  const ref = (headers) => dispatch({ method: "GET", pathname: "/", headers, query: new URLSearchParams("ref=ravi") }, {});
  const first = await ref({});
  assert.match(String(first.headers["Set-Cookie"]), /^mc_ref=ravi;/);
  assert.equal(first.headers["Cache-Control"], undefined);
  // Someone who already has a code gets no new cookie, and that copy must not be stored either.
  const again = await ref({ cookie: "mc_ref=suresh" });
  assert.equal(again.headers?.["Cache-Control"], undefined);
});
