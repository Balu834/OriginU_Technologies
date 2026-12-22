/**
 * The AI Lead Caller page: reachable, priced from one place, and saying
 * only what an early-access product can honestly say.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { dispatch } from "../routes/router.mjs";
import { handleChat, CHAT_GREETING, VOICE_GREETING } from "../routes/chat.mjs";
import { SITE_URL } from "../lib/seoContent.mjs";
import { VOICE_PAGE_PATH, VOICE_PLANS, VOICE_EXTRA_MINUTE } from "../lib/voicePage.mjs";

const get = (pathname, deps = {}) =>
  dispatch({ method: "GET", pathname, headers: {}, query: new URLSearchParams() }, deps);

const pageHtml = async () => String((await get(VOICE_PAGE_PATH)).html);

test("the AI Lead Caller page loads for anyone, with a title, description and canonical link", async () => {
  const res = await get(VOICE_PAGE_PATH);
  assert.equal(res?.status, 200);
  const html = String(res.html);
  const title = html.match(/<title>(.*?)<\/title>/)[1].replaceAll("&amp;", "&");
  assert.ok(title.length <= 60, `title is ${title.length} characters`);
  const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
  assert.ok(desc.length <= 160, `description is ${desc.length} characters`);
  assert.ok(html.includes(`<link rel="canonical" href="${SITE_URL}${VOICE_PAGE_PATH}">`));
  assert.equal(html.match(/<h1>/g)?.length, 1);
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
  assert.match(html, /only people who gave you their number and asked to be contacted/);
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

test("the sitemap lists the page", async () => {
  const res = await get("/sitemap.xml");
  assert.ok(res.rawText.includes(`<loc>${SITE_URL}${VOICE_PAGE_PATH}</loc>`));
});
