/**
 * The search pages and the list of languages behind them: every page loads
 * at its own address, promises only a language on the list, and keeps the
 * home page's rules about what an early-access product can honestly say.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { dispatch } from "../routes/router.mjs";
import { VOICE_NAME, VOICE_URL } from "../lib/landingPage.mjs";
import { CALL_LANGUAGES, INDIAN_LANGUAGES, OPENING_IN_ENGLISH, SAMPLE_BUSINESS, languagePath } from "../lib/languages.mjs";
import { SEARCH_PAGES } from "../lib/searchPages.mjs";

const quietly = async (fn) => {
  const original = console.log;
  console.log = () => {};
  try { return await fn(); } finally { console.log = original; }
};
const get = (pathname, config = {}) =>
  quietly(() => dispatch({ method: "GET", pathname, headers: {}, query: new URLSearchParams() }, { config }));
const htmlOf = async (pathname) => String((await get(pathname)).html);
/** The words a visitor reads: no styles, scripts or tags. */
const textOf = (html) => html.replace(/<style>.*?<\/style>/s, "").replace(/<script.*?<\/script>/gs, "").replace(/<[^>]+>/g, " ");

test("the AI's languages are the eleven Indian languages its call platform supports, and English", () => {
  assert.deepEqual(CALL_LANGUAGES.map((l) => l.name).sort(), [
    "Assamese", "Bengali", "English", "Gujarati", "Hindi", "Kannada", "Malayalam", "Marathi", "Odia", "Punjabi", "Tamil", "Telugu",
  ]);
  assert.equal(INDIAN_LANGUAGES.length, 11);
  for (const lang of CALL_LANGUAGES) {
    assert.ok(lang.opening.includes(SAMPLE_BUSINESS), `${lang.name}: the sample line names the made-up business`);
    assert.ok(lang.hello && lang.native && /^[a-z]{2}$/.test(lang.code), lang.name);
  }
});

test("there is a page for each Indian language, and four more", () => {
  assert.deepEqual(SEARCH_PAGES.slice(0, 11).map((p) => p.path), INDIAN_LANGUAGES.map(languagePath));
  assert.deepEqual(SEARCH_PAGES.slice(11).map((p) => p.path), [
    "/ai-calling-agent-in-hyderabad", "/ai-calling-agent-for-real-estate", "/ai-telecaller", "/ai-voice-agent",
  ]);
});

test("every search page loads at its own address with its own title, description, canonical link and one h1", async () => {
  const titles = new Set();
  const descriptions = new Set();
  for (const page of SEARCH_PAGES) {
    const res = await get(page.path);
    assert.equal(res?.status, 200, page.path);
    const html = String(res.html);
    const title = html.match(/<title>(.*?)<\/title>/)[1].replaceAll("&amp;", "&");
    assert.ok(title.length <= 60, `${page.path}: title is ${title.length} characters`);
    assert.ok(title.endsWith(`| ${VOICE_NAME}`), page.path);
    const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
    assert.ok(desc.length >= 110 && desc.length <= 160, `${page.path}: description is ${desc.length} characters`);
    assert.ok(html.includes(`<link rel="canonical" href="${VOICE_URL}${page.path}">`), page.path);
    assert.ok(html.includes(`<meta property="og:url" content="${VOICE_URL}${page.path}">`), page.path);
    assert.equal(html.match(/<h1>/g)?.length, 1, page.path);
    titles.add(title);
    descriptions.add(desc);
  }
  assert.equal(titles.size, SEARCH_PAGES.length, "no two pages share a title");
  assert.equal(descriptions.size, SEARCH_PAGES.length, "no two pages share a description");
});

test("an address for a language the AI does not speak is not a page", async () => {
  assert.equal(await get("/ai-calling-agent-in-urdu"), null);
  assert.equal(await get("/ai-calling-agent-in-english"), null);
});

test("each language page shows that language's opening line as a labelled sample, with its meaning in English", async () => {
  for (const lang of INDIAN_LANGUAGES) {
    const html = await htmlOf(languagePath(lang));
    assert.ok(html.includes(`<h1>AI calling agent <span class="it">in ${lang.name}</span></h1>`), lang.name);
    assert.ok(html.includes(`lang="${lang.code}">${lang.opening.replaceAll("'", "&#39;")}</li>`), `${lang.name}: its opening line`);
    assert.ok(html.includes(`<span class="pill">Sample</span>`), lang.name);
    assert.ok(html.includes(`In English: ${OPENING_IN_ENGLISH}`), lang.name);
    assert.ok(html.includes(`${SAMPLE_BUSINESS} is made up.`), lang.name);
    // No other language's sample line is on the page.
    for (const other of INDIAN_LANGUAGES) {
      if (other !== lang) assert.ok(!html.includes(other.opening.replaceAll("'", "&#39;")), `${lang.name} page shows ${other.name}`);
    }
  }
});

test("every search page keeps the home page's rules: early access, own leads only, truthful about being an AI", async () => {
  for (const page of SEARCH_PAGES) {
    const html = await htmlOf(page.path);
    assert.match(html, /Early access · set up with you on WhatsApp/, page.path);
    assert.match(html, /No bought lists, no strangers/, page.path);
    assert.match(html, /If someone asks, it says truthfully that it is an AI assistant/, page.path);
    assert.match(html, /Pay only after your demo/, page.path);
  }
});

test("no search page promises a response time, a result or a customer count", async () => {
  for (const page of SEARCH_PAGES) {
    const text = textOf(await htmlOf(page.path));
    assert.doesNotMatch(text, /\b\d+\s*(seconds?|secs?)\b/i, `${page.path}: a response time in seconds`);
    assert.doesNotMatch(text, /within (a|one|\d+) minutes?/i, `${page.path}: a response time in minutes`);
    assert.doesNotMatch(text, /guarantee|more customers|more sales|\d+\s*(businesses|customers|clients)\b/i, page.path);
    assert.doesNotMatch(text, /all Indian languages|22 (Indian )?languages|every Indian language/i, `${page.path}: more languages than the list`);
  }
});

test("each page's FAQ is also FAQPage structured data, and it says where it sits under the home page", async () => {
  for (const page of SEARCH_PAGES) {
    const html = await htmlOf(page.path);
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));
    const faq = blocks.find((b) => b["@type"] === "FAQPage");
    assert.ok(faq.mainEntity.length >= 4, page.path);
    for (const q of faq.mainEntity) assert.ok(html.includes(`<summary>${q.name}</summary>`), `${page.path}: ${q.name}`);
    const crumbs = blocks.find((b) => b["@type"] === "BreadcrumbList");
    assert.deepEqual(crumbs.itemListElement.map((i) => i.item), [`${VOICE_URL}/`, `${VOICE_URL}${page.path}`], page.path);
    // No ratings or reviews: there are none yet.
    assert.ok(!html.includes("aggregateRating") && !html.includes('"review"'), page.path);
  }
});

test("the home page and every search page link to every search page, and each search page links home", async () => {
  const pages = ["/", ...SEARCH_PAGES.map((p) => p.path)];
  for (const from of pages) {
    const html = await htmlOf(from);
    for (const to of SEARCH_PAGES) assert.ok(html.includes(`href="${to.path}"`), `${from} links to ${to.path}`);
    if (from !== "/") {
      assert.ok(html.includes(`<a class="brand" href="/">`), from);
      assert.ok(html.includes(`<a href="/#pricing">Prices</a>`), `${from}: the menu leads to the home page's sections`);
    }
  }
});

test("a language page marks its own chip, so the reader sees which language they are on", async () => {
  const html = await htmlOf("/ai-calling-agent-in-tamil");
  assert.equal(html.match(/aria-current="page"/g)?.length, 1);
  assert.ok(html.includes(`<a href="/ai-calling-agent-in-tamil" aria-current="page">Tamil <small lang="ta">தமிழ்</small></a>`));
});

test("the search pages wear CallNext's colours and carry the analytics tag only when it is set", async () => {
  const html = await htmlOf("/ai-telecaller");
  const css = html.slice(html.indexOf("<style>"), html.indexOf("</style>")).replace(/\.wa-float[^{]*\{[^}]*\}/g, "");
  assert.doesNotMatch(css, /#25d366|37,\s*211,\s*102/i);
  assert.match(css, /--accent:#8a1fc4;/);
  assert.ok(!html.includes("googletagmanager"));
  const tagged = String((await get("/ai-telecaller", { GA_MEASUREMENT_ID: "G-TEST12345" })).html);
  assert.ok(tagged.includes("https://www.googletagmanager.com/gtag/js?id=G-TEST12345"));
});
