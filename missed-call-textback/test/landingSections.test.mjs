import test from "node:test";
import assert from "node:assert/strict";
import { landingPage } from "../lib/landing.mjs";
import templates from "../templates.json" with { type: "json" };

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

test("the hero picture is a 3D scene built from the page's own HTML and CSS", () => {
  const html = landingPage();
  assert.match(html, /\.stage \{[^}]*perspective:1300px/);
  assert.match(html, /\.mock \{[^}]*transform-style:preserve-3d/);
  // The phone, the three cards and the chat are still real text, not a picture or a canvas.
  for (const piece of ['class="phone"', 'class="float f-call"', 'class="float f-alert"', 'class="leadcard"', "Lead created"]) {
    assert.ok(html.includes(piece), piece);
  }
  assert.doesNotMatch(html, /<canvas|<video|<img /);
  // Nothing may flatten the scene: no opacity, filter or clipping on the scene or the phone.
  for (const rule of [/\n  \.mock \{[^}]*\}/, /\n  \.phone \{[^}]*\}/, /\.stage\.wait \.phone \{[^}]*\}/]) {
    assert.doesNotMatch(html.match(rule)[0], /opacity|filter|overflow|clip-path|mask/);
  }
});

test("the hero story plays once and then the page stays still", () => {
  const html = landingPage();
  assert.doesNotMatch(html, /infinite/);
  // The last piece to arrive starts at 4.2s and takes .65s: under five seconds in all.
  const delays = [...html.matchAll(/\.stage\.go [^{]*\{ animation-delay:([\d.]+)s; \}/g)].map((m) => Number(m[1]));
  assert.ok(delays.length >= 8, "every step of the story has its own start time");
  assert.ok(Math.max(...delays) + 0.65 < 5, `the story ends at ${Math.max(...delays) + 0.65}s`);
  // Only transform and opacity are animated, which phones can do without redrawing the page.
  for (const [, frames] of html.matchAll(/@keyframes (?:scene-\w+|tip-in|lay-flat|draw-line) (\{.*\})/g)) {
    const props = [...frames.matchAll(/([a-z-]+):/g)].map((m) => m[1]);
    assert.deepEqual(props.filter((p) => p !== "transform" && p !== "opacity"), [], frames);
  }
});

test("the only page script leaves the finished scene alone for visitors who want less motion", () => {
  const html = landingPage();
  const scripts = [...html.matchAll(/<script>(.*?)<\/script>/gs)].map((m) => m[1]);
  assert.equal(scripts.length, 1);
  const [js] = scripts;
  assert.ok(js.length < 1500, `the script is ${js.length} characters`);
  // It bails out before hiding anything, so reduced motion and old browsers see the settled scene.
  assert.ok(js.indexOf("prefers-reduced-motion: reduce") < js.indexOf("classList.add('wait')"));
  assert.ok(js.indexOf("window.IntersectionObserver") < js.indexOf("classList.add('wait')"));
  // Pieces are hidden only while that script is waiting to play them.
  for (const [rule] of html.matchAll(/\n  [^\n@{]*\{[^}]*opacity:0;[^}]*\}/g)) {
    assert.match(rule, /\.stage\.wait |#nav-toggle/, rule);
  }
  assert.match(html, /@media \(prefers-reduced-motion: reduce\) \{[^@]*animation:none !important/);
  // The tilt is for a desktop mouse only.
  assert.match(js, /\(hover:hover\) and \(pointer:fine\)/);
  assert.doesNotMatch(js, /deviceorientation/);
});

test("scroll effects are an extra: browsers without them show the plain page", () => {
  const html = landingPage();
  const start = html.indexOf("@supports (animation-timeline: view())");
  assert.ok(start > 0);
  assert.equal(html.indexOf("animation-timeline:view()"), html.indexOf("animation-timeline:view()", start), "every scroll effect sits inside the @supports block");
  // Prices and questions stay flat.
  assert.doesNotMatch(html.slice(start, html.indexOf("@keyframes tip-in", start)), /\.plan|details\.faq/);
});

test("phones get a solid top bar, all four story steps and audience cards that fit", () => {
  const html = landingPage();
  assert.match(html, /@media \(max-width: 1000px\) \{\s*header \{[^}]*backdrop-filter:none/);
  const phone = html.match(/@media \(max-width: 560px\) \{\s*\.mock \{.*?\n  \}/s)[0];
  assert.doesNotMatch(phone, /display:none/);
  assert.match(phone, /\.f-alert \{[^}]*bottom:-\d+px/);
  assert.match(html, /@media \(max-width: 560px\) \{\s*\.who-grid \.card \{[^}]*flex-direction:column/);
});

test("the scene's size rules leave no gap between two breakpoints", () => {
  const html = landingPage();
  // A rule closed at both ends misses a window 1279.5px wide; these are open at one end.
  assert.doesNotMatch(html, /max-width: 1279px|min-width: 1001px|min-width: 561px/);
  assert.match(html, /\n  \.mock \{ --sc:\.86; margin-right:76px; \}/);
  assert.match(html, /@media \(min-width: 1280px\) \{ \.mock \{ --sc:1;/);
  assert.match(html, /@media \(max-width: 1000px\) \{ \.mock \{ --sc:1; margin-right:0; \}/);
});

test("the example is a clinic, and its chat says what the product really says", () => {
  const html = landingPage();
  assert.doesNotMatch(html, /City Electricals|AC not cooling/);
  assert.ok(html.includes("<b>Sample Dental Clinic</b>"));
  const opening = templates.missed_call_immediate.body.split(", and {{owner_name}}")[0].replace("{{business_name}}", "Sample Dental Clinic");
  assert.ok(html.includes(`<div class="bub out">${opening}.<`), "the first message drifted from templates.json");
  assert.ok(html.includes(`<div class="bub out">${templates._conversation_clinic.ask_day}<`), "the question drifted from templates.json");
});

test("the page says plainly that Meta bills the owner, and never that no Meta step or card is needed at all", () => {
  const html = landingPage();
  const pricing = html.slice(html.indexOf('<section id="pricing"'), html.indexOf("</main>"));
  assert.match(pricing, /Meta bills it to you, so you add your own payment method at Meta, such as a card\. Without it, your callers get no message\./);
  assert.doesNotMatch(html, /No Facebook or Meta steps|No credit card/i);
  assert.doesNotMatch(html, /no card needed(?! to sign up)/i);
});

test("the questions say why the free WhatsApp Business app is not enough", () => {
  assert.match(landingPage(), /<summary>Isn&#39;t the free WhatsApp Business app enough\?<\/summary>\s*<p>Not for missed calls\./);
});
