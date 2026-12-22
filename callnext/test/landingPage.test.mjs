/**
 * The CallNext home page: priced from one place, in its own colours, and
 * saying only what an early-access product can honestly say.
 */
import test from "node:test";
import fs from "node:fs";
import assert from "node:assert/strict";
import { dispatch } from "../routes/router.mjs";
import { CHAT_GREETING } from "../lib/support.mjs";
import { VOICE_PAGE_PATH, VOICE_PLANS, VOICE_EXTRA_MINUTE, VOICE_NAME, VOICE_URL } from "../lib/landingPage.mjs";
import { CALL_LANGUAGES } from "../lib/languages.mjs";
import { SEARCH_PAGES } from "../lib/searchPages.mjs";

const quietly = async (fn) => {
  const original = console.log;
  console.log = () => {};
  try { return await fn(); } finally { console.log = original; }
};
const get = (pathname, config = {}, query = {}) =>
  quietly(() => dispatch({ method: "GET", pathname, headers: {}, query: new URLSearchParams(query) }, { config }));

const pageHtml = async () => String((await get(VOICE_PAGE_PATH)).html);

test("the home page loads for anyone, with a title, description and canonical link", async () => {
  const res = await get(VOICE_PAGE_PATH);
  assert.equal(res?.status, 200);
  const html = String(res.html);
  const title = html.match(/<title>(.*?)<\/title>/)[1].replaceAll("&amp;", "&");
  assert.ok(title.length <= 60, `title is ${title.length} characters`);
  const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
  assert.ok(desc.length <= 160, `description is ${desc.length} characters`);
  assert.ok(html.includes(`<link rel="canonical" href="${VOICE_URL}/">`));
  assert.equal(html.match(/<h1>/g)?.length, 1);
});

test("the page carries the product's name in its title, header and footer", async () => {
  const html = await pageHtml();
  assert.ok(html.match(/<title>(.*?)<\/title>/)[1].startsWith(`${VOICE_NAME}:`));
  assert.equal(html.match(new RegExp(`<a class="brand" href="${VOICE_PAGE_PATH}">.*?</span> ${VOICE_NAME}</a>`, "g"))?.length, 2);
});

test("it shows every plan with its price and minutes, and the extra-minute price", async () => {
  const html = await pageHtml();
  assert.equal(VOICE_PLANS.length, 3);
  for (const plan of VOICE_PLANS) {
    assert.ok(html.includes(`<h3>${plan.name}</h3>`), plan.name);
    assert.ok(html.includes(`<div class="amount">${plan.price}</div>`), plan.price);
    assert.ok(html.includes(`${plan.minutes} call minutes included`), `${plan.name} minutes`);
  }
  assert.ok(html.includes(`Extra minutes are ${VOICE_EXTRA_MINUTE} each`));
});

test("it says it is early access, who the AI calls, and that it is truthful about being an AI", async () => {
  const html = await pageHtml();
  assert.match(html, /early access/i);
  assert.match(html, /It calls the leads your business collected: enquiries, ad leads, old leads and past customers/);
  assert.match(html, /No bought lists, no strangers/);
  assert.match(html, /If someone asks, it says truthfully that it is an AI assistant/);
});

test("it promises no response time, result or customer count", async () => {
  const text = (await pageHtml()).replace(/<style>.*?<\/style>/s, "").replace(/<[^>]+>/g, " ");
  assert.doesNotMatch(text, /\b\d+\s*(seconds?|secs?)\b/i, "a response time in seconds");
  assert.doesNotMatch(text, /within (a|one|\d+) minutes?/i, "a response time in minutes");
  assert.doesNotMatch(text, /guarantee|more customers|more sales|\d+\s*(businesses|customers|clients)\b/i);
});

test("its FAQ is also valid FAQPage structured data", async () => {
  const html = await pageHtml();
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));
  const faq = blocks.find((b) => b["@type"] === "FAQPage");
  assert.ok(faq.mainEntity.length >= 4);
  for (const q of faq.mainEntity) assert.ok(html.includes(`<summary>${q.name}</summary>`), q.name);
});

test("it uses the words people search for: in the title, the description, a heading and the FAQ", async () => {
  const html = await pageHtml();
  assert.equal(html.match(/<title>(.*?)<\/title>/)[1], `${VOICE_NAME}: AI Calling Agent in 11 Indian Languages`);
  assert.match(html.match(/<meta name="description" content="([^"]*)">/)[1], /AI calling agent for businesses in India/);
  assert.ok(html.includes('<h2>How the AI calling agent <span class="it">works</span></h2>'));
  assert.ok(html.includes("<summary>Is CallNext an AI calling agent or an AI voice agent?</summary>"));
  assert.ok(html.includes("<summary>Is it like an AI telecaller?</summary>"));
  // The headline itself is unchanged.
  assert.ok(html.includes('<h1>You get leads. <span class="it">The AI calls them all.</span></h1>'));
});

test("search engines are told what the product is and what each plan costs, with no ratings", async () => {
  const html = await pageHtml();
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));
  const app = blocks.find((b) => b["@type"] === "SoftwareApplication");
  assert.equal(app.name, VOICE_NAME);
  assert.equal(app.url, `${VOICE_URL}/`);
  assert.deepEqual(app.offers.map((o) => [o.name, o.price, o.priceCurrency]),
    VOICE_PLANS.map((p) => [p.name, p.price.replace(/\D/g, ""), "INR"]));
  assert.deepEqual(app.offers.map((o) => o.price), ["999", "1499", "2499"]);
  assert.equal(app.aggregateRating, undefined);
  assert.equal(app.review, undefined);
});

test("every 'Ask for a demo' button opens a WhatsApp chat with us with a greeting typed, or an email without a number", async () => {
  const html = await pageHtml();
  assert.ok(html.match(/href="\/chat\?from=voice"/g).length >= 4);
  const chat = await get("/chat", { SUPPORT_WHATSAPP_NUMBER: "+91 90000 00001" }, { from: "voice" });
  assert.equal(chat.status, 302);
  assert.equal(chat.headers.Location, `https://wa.me/919000000001?text=${encodeURIComponent(CHAT_GREETING)}`);
  const byEmail = await get("/chat", { SUPPORT_EMAIL: "help@example.test" });
  assert.ok(byEmail.headers.Location.startsWith("mailto:help@example.test?"));
});

test("the home page links to log in, in the menu and in the footer", async () => {
  const html = await pageHtml();
  assert.equal(html.match(/href="\/login"/g)?.length, 3);
});

test("search engines get the home page and every search page, and are kept off the private pages", async () => {
  const sitemap = await get("/sitemap.xml");
  assert.deepEqual(
    [...sitemap.rawText.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]),
    [`${VOICE_URL}/`, ...SEARCH_PAGES.map((page) => `${VOICE_URL}${page.path}`)],
  );
  const robots = (await get("/robots.txt")).rawText;
  assert.ok(robots.includes(`Sitemap: ${VOICE_URL}/sitemap.xml`));
  for (const path of ["/dashboard", "/call", "/login", "/webhook"]) assert.ok(robots.includes(`Disallow: ${path}\n`), path);
});

test("shared links get CallNext's own preview picture, a 1200x630 PNG small enough for WhatsApp", async () => {
  const html = await pageHtml();
  assert.ok(html.includes(`<meta property="og:image" content="${VOICE_URL}/og-callnext.png">`));
  assert.ok(html.includes(`<meta name="twitter:card" content="summary_large_image">`));
  const png = fs.readFileSync(new URL("../public/og-callnext.png", import.meta.url));
  assert.equal(png.subarray(1, 4).toString("ascii"), "PNG");
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  assert.ok(png.length < 300 * 1024, "keep it small: WhatsApp can drop large preview images");
});

test("the sample call is labelled as made up, and reads in all three languages without any script", async () => {
  const html = await pageHtml();
  assert.match(html, /This is a sample\. The clinic, the person and the details are made up\./);
  // The languages are radio buttons, so the tabs work with scripts off; the first is chosen.
  assert.equal(html.match(/<input type="radio" name="lang" id="lang-(te|hi|en)"/g)?.length, 3);
  assert.match(html, /<input type="radio" name="lang" id="lang-te" checked>/);
  for (const id of ["te", "hi", "en"]) {
    assert.ok(html.includes(`<label for="lang-${id}"`), id);
    const panel = html.match(new RegExp(`<div class="turns" data-lang="${id}">([\\s\\S]*?)</div>\\s*(?=<div class="turns"|</div>\\s*<div class="sum">)`));
    assert.ok(panel, `the ${id} call is on the page`);
    assert.equal(panel[1].match(/<div class="turn (ai|them)">/g)?.length, 7, id);
  }
  // The play button is the only part that needs a script, so it starts hidden.
  assert.match(html, /<button class="play" type="button" hidden>/);
});

test("in the sample call the AI keeps the page's own rules: it gives no price and confirms no time", async () => {
  const html = await pageHtml();
  const aiLines = [...html.matchAll(/<div class="turn ai">[\s\S]*?<\/div>/g)].map((m) => m[0].replace(/<[^>]+>/g, " "));
  assert.equal(aiLines.length, 12, "four AI turns in each of three languages");
  for (const line of aiLines) assert.doesNotMatch(line, /₹|\brupees?\b|Rs\.?\s*\d|\b\d{2,}\b/i, line);
  // In English, the answer to "What is the fee?" hands the question to the business.
  assert.match(html, /The clinic will tell you that\. I have noted your question\./);
  assert.match(html, /The clinic team will confirm the time\./);
});

test("the examples by kind of business are tabs that work without script, and are called examples", async () => {
  const html = await pageHtml();
  assert.equal(html.match(/<input type="radio" name="use" id="use-\d"/g)?.length, 4);
  assert.equal(html.match(/<article class="use" data-use="\d">/g)?.length, 4);
  assert.match(html, /These are examples\. We write your questions with you during setup\./);
});

test("CallNext has its own colours: none of MissedCall's green is left, except on the WhatsApp button", async () => {
  const html = await pageHtml();
  const css = html.slice(html.indexOf("<style>"), html.indexOf("</style>"));
  const ours = css.replace(/\.wa-float[^{]*\{[^}]*\}/g, "");
  for (const green of [/37,\s*211,\s*102/, /#25d366/i, /#0c7f57/i, /#2ee07a/i, /#1fbf62/i, /#5df0a0/i, /#04130d/i, /#e1f4ea/i]) {
    assert.doesNotMatch(ours, green);
  }
  assert.match(css, /--accent:#8a1fc4;/);
  assert.match(css, /\.wa-float \{ background:#25d366;/);
});

test("CallNext has its own tab icon, carried in the page", async () => {
  const html = await pageHtml();
  assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="data:image\/svg\+xml,[^"]+">/);
  assert.ok(!html.includes('href="/favicon.svg"'));
});

test("the headline keeps its words in one h1, with the second phrase in the accent colour and the heading's own font", async () => {
  const html = await pageHtml();
  assert.ok(html.includes('<h1>You get leads. <span class="it">The AI calls them all.</span></h1>'));
  // The accent phrase is the same font as the rest of the headline: no italic serif anywhere on the page.
  assert.doesNotMatch(html, /Fraunces|font-style:\s*italic|Georgia/);
  assert.match(html, /\.it \{ color:var\(--accent\); \}/);
  // The band of sound-wave bars behind the phone is decoration only.
  assert.match(html, /<div class="wave" aria-hidden="true"><i style="--h:\d+px;/);
});

test("the greetings strip shows only the languages the caller speaks, and hides its repeat", async () => {
  const html = await pageHtml();
  const strip = html.match(/<div class="greet">[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/)[0];
  const tracks = strip.match(/<div class="greet-track"[^>]*>/g);
  assert.deepEqual(tracks, ['<div class="greet-track">', '<div class="greet-track" aria-hidden="true">']);
  const names = new Set([...strip.matchAll(/<small>(.*?)<\/small>/g)].map((m) => m[1]));
  assert.deepEqual([...names].sort(), CALL_LANGUAGES.map((l) => l.name).sort());
});
