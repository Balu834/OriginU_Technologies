import test from "node:test";
import assert from "node:assert/strict";
import { landingPage } from "../lib/landing.mjs";

const PRIMARY = /<a class="btn btn-primary btn-lg" href="\/signup">Get MissedCall Free for 1 Month<\/a>/g;
const CHAT = /<a class="btn btn-ghost btn-lg" href="\/chat\?from=site">Chat with us on WhatsApp<\/a>/g;

test("the homepage runs problem → how → features → who → demo → offer, in that order", () => {
  const html = landingPage({ chat: true });
  const ids = ["top", "problem", "how", "features", "who", "demo", "pricing"];
  const at = ids.map((id) => html.indexOf(`<section class="hero" id="${id}"`) >= 0
    ? html.indexOf(`<section class="hero" id="${id}"`)
    : html.indexOf(`<section id="${id}"`));
  for (const [i, pos] of at.entries()) assert.ok(pos > 0, `section #${ids[i]} is missing`);
  assert.deepEqual([...at].sort((a, b) => a - b), at, "sections are out of order");
});

test("the hero carries the headline, the subheadline and both buttons", () => {
  const html = landingPage({ chat: true });
  const hero = html.slice(html.indexOf('<section class="hero"'), html.indexOf('<section id="problem"'));
  assert.match(hero, /<h1>Every missed call could be a lost customer\. <span class="hl">MissedCall turns it into a WhatsApp lead\.<\/span><\/h1>/);
  assert.match(hero, /Automatic WhatsApp reply within seconds\. Collect the problem, area, name and urgency\.\s+Get alerted and call back before they choose someone else\./);
  assert.equal(hero.match(PRIMARY)?.length, 1);
  assert.equal(hero.match(CHAT)?.length, 1);
});

test("the free-month button is in the hero and again at the bottom", () => {
  const html = landingPage({ chat: true });
  assert.equal(html.match(PRIMARY)?.length, 2);
  const offer = html.slice(html.indexOf('<section id="pricing"'), html.indexOf("</main>"));
  assert.equal(offer.match(PRIMARY)?.length, 1);
  assert.equal(offer.match(CHAT)?.length, 1);
});

test("without a support number the secondary button points at the demo instead", () => {
  const html = landingPage();
  assert.doesNotMatch(html, /\/chat/);
  assert.match(html, /<a class="btn btn-ghost btn-lg" href="#demo">Watch the demo<\/a>/);
});

test("the button names the real trial length if it is not a month", () => {
  const html = landingPage({ plans: { FREE: { price: "Free", leads: 25, messages: 250, trialDays: 14 } } });
  assert.match(html, /Get MissedCall Free for 14 Days/);
  assert.doesNotMatch(html, /Free for 1 Month/);
});

test("problem, steps, features and audiences use the agreed copy", () => {
  const html = landingPage();
  assert.match(html, /You are on a job\. The phone rings\. You miss it\./);
  assert.match(html, /The customer calls the next business\./);
  for (const title of ["Missed call", "Instant WhatsApp reply", "Customer shares details", "You get alerted", "You call back"]) {
    assert.match(html, new RegExp(`<h3>${title}</h3>`), `missing step ${title}`);
  }
  for (const title of ["Automatic reply", "Lead collection", "WhatsApp alert", "Mobile dashboard",
    "One-tap call and WhatsApp", "Lead statuses", "Done-for-you setup"]) {
    assert.match(html, new RegExp(`<h3>${title}</h3>`), `missing feature ${title}`);
  }
  for (const who of ["Plumbers", "Electricians", "AC technicians", "Pest control", "Cleaning services",
    "Appliance repair", "Salons", "Clinics"]) {
    assert.match(html, new RegExp(`<h3>${who}</h3>`), `missing audience ${who}`);
  }
});

test("the demo is embedded, with a link to the full walkthrough", () => {
  const html = landingPage();
  assert.match(html, /<iframe src="https:\/\/www\.youtube-nocookie\.com\/embed\/VM2UVuFrCTw\?rel=0"/);
  assert.match(html, /href="https:\/\/youtu\.be\/NzNNUUhT8ls"/);
});

test("no customer quote is shown until a real one is supplied", () => {
  assert.doesNotMatch(landingPage(), /class="proof"|<blockquote/);
  assert.doesNotMatch(landingPage({ proof: { name: "Only a name" } }), /class="proof"/);

  const html = landingPage({ proof: { quote: "Got <3> jobs", name: "Ravi", business: "Ravi AC Service" } });
  assert.match(html, /<blockquote>“Got &lt;3&gt; jobs”<\/blockquote>/);
  assert.match(html, /<figcaption>Ravi, Ravi AC Service<\/figcaption>/);
  // It sits under the demo, before the offer.
  assert.ok(html.indexOf('class="proof"') > html.indexOf('<section id="demo"'));
  assert.ok(html.indexOf('class="proof"') < html.indexOf('<section id="pricing"'));
});
