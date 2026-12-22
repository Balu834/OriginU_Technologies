/**
 * The CallNext page (the AI lead caller): reachable at its own address
 * and on the main site, priced from one place, and saying only what an
 * early-access product can honestly say.
 */
import test from "node:test";
import fs from "node:fs";
import assert from "node:assert/strict";
import { dispatch } from "../routes/router.mjs";
import { handleChat, CHAT_GREETING, VOICE_GREETING } from "../routes/chat.mjs";
import { SITE_URL } from "../lib/seoContent.mjs";
import { VOICE_PAGE_PATH, VOICE_PLANS, VOICE_EXTRA_MINUTE, VOICE_NAME, VOICE_HOST, VOICE_URL } from "../lib/voicePage.mjs";

const get = (pathname, deps = {}, host) =>
  dispatch({ method: "GET", pathname, headers: host ? { host } : {}, query: new URLSearchParams() }, deps);

const pageHtml = async () => String((await get(VOICE_PAGE_PATH)).html);

test("the AI Lead Caller page loads for anyone, with a title, description and canonical link", async () => {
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

test("on its own address the home page is the CallNext page, and its name links back to that home", async () => {
  for (const host of [VOICE_HOST, VOICE_HOST.toUpperCase(), `${VOICE_HOST}:443`]) {
    const res = await get("/", {}, host);
    assert.equal(res?.status, 200, host);
    assert.ok(String(res.html).includes(`<link rel="canonical" href="${VOICE_URL}/">`), host);
    assert.equal(String(res.html).match(/<a class="brand" href="\/">/g)?.length, 2, host);
  }
});

test("on every other address the home page is still the MissedCall home page", async () => {
  for (const host of [undefined, "missedcall.originutech.in", "localhost:3000", `not${VOICE_HOST}`]) {
    const html = String((await get("/", {}, host)).html);
    assert.ok(html.includes(`<link rel="canonical" href="${SITE_URL}/">`), String(host));
    assert.ok(!html.includes(`${VOICE_NAME}:`), String(host));
  }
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

test("the page's WhatsApp link types a greeting about the AI lead caller, other links keep theirs", () => {
  const config = { SUPPORT_WHATSAPP_NUMBER: "+91 90000 00001" };
  const open = (from) => {
    const original = console.log;
    console.log = () => {};
    try {
      return handleChat({ method: "GET", pathname: "/chat", query: new URLSearchParams({ from }), headers: {} }, { config });
    } finally { console.log = original; }
  };
  assert.equal(open("voice").headers.Location, `https://wa.me/919000000001?text=${encodeURIComponent(VOICE_GREETING)}`);
  assert.equal(open("site").headers.Location, `https://wa.me/919000000001?text=${encodeURIComponent(CHAT_GREETING)}`);
  assert.notEqual(VOICE_GREETING, CHAT_GREETING);
});

test("each address has its own sitemap: CallNext lists its home page, the main site lists its own pages", async () => {
  const own = await get("/sitemap.xml", {}, VOICE_HOST);
  assert.deepEqual([...own.rawText.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]), [`${VOICE_URL}/`]);
  assert.ok((await get("/robots.txt", {}, VOICE_HOST)).rawText.includes(`Sitemap: ${VOICE_URL}/sitemap.xml`));

  const main = await get("/sitemap.xml");
  assert.ok(main.rawText.includes(`<loc>${SITE_URL}/</loc>`));
  assert.ok(!main.rawText.includes(VOICE_PAGE_PATH) && !main.rawText.includes(VOICE_HOST));
  assert.ok((await get("/robots.txt")).rawText.includes(`Sitemap: ${SITE_URL}/sitemap.xml`));
});

test("shared links get CallNext's own preview picture, a 1200x630 PNG small enough for WhatsApp", async () => {
  const html = await pageHtml();
  assert.ok(html.includes(`<meta property="og:image" content="${VOICE_URL}/og-callnext.png">`));
  assert.ok(html.includes(`<meta name="twitter:card" content="summary_large_image">`));
  const png = fs.readFileSync(new URL("../og-callnext.png", import.meta.url));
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
  // The MissedCall home page keeps its own.
  const home = String((await get("/")).html);
  assert.match(home, /--accent:#0c7f57;/);
  assert.doesNotMatch(home, /--accent:#8a1fc4;/);
});

test("CallNext has its own tab icon, carried in the page", async () => {
  const html = await pageHtml();
  assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="data:image\/svg\+xml,[^"]+">/);
  assert.ok(!html.includes('href="/favicon.svg"'));
});

test("the headline keeps its words in one h1, with the second phrase in the accent style", async () => {
  const html = await pageHtml();
  assert.ok(html.includes('<h1>You get leads. <span class="it">The AI calls them all.</span></h1>'));
  assert.match(html, /<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2\?family=Fraunces:[^"]+">/);
  // The band of sound-wave bars behind the phone is decoration only.
  assert.match(html, /<div class="wave" aria-hidden="true"><i style="--h:\d+px;/);
});

test("the greetings strip shows only the three languages the caller speaks, and hides its repeat", async () => {
  const html = await pageHtml();
  const strip = html.match(/<div class="greet">[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/)[0];
  const tracks = strip.match(/<div class="greet-track"[^>]*>/g);
  assert.deepEqual(tracks, ['<div class="greet-track">', '<div class="greet-track" aria-hidden="true">']);
  const names = new Set([...strip.matchAll(/<small>(.*?)<\/small>/g)].map((m) => m[1]));
  assert.deepEqual([...names].sort(), ["English", "Hindi", "Telugu"]);
});
