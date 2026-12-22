/**
 * The CallNext page: the AI lead caller, a second product sold from this
 * site, with its own name, address and prices. It is the home page of
 * VOICE_HOST and is also served at /ai-lead-caller on the main site.
 *
 * It is in early access: each business is set up by hand, and the page says
 * so. Every statement here has to stay true of what we can deliver today.
 * In particular the page never states a response time, a result, a customer
 * or a number of calls, and it says plainly who the AI may call: only
 * people who gave the business their number and asked to be contacted.
 *
 * The prices live in VOICE_PLANS below and nowhere else.
 */
import { escapeHtml } from "./views.mjs";
import { STYLES, FONT_LINKS, OG_IMAGE_TAGS, ICON_LINK, icon, jsonLd, faqData } from "./landing.mjs";
import { SITE_URL } from "./seoContent.mjs";

export const VOICE_PAGE_PATH = "/ai-lead-caller";

/** The product's name, and the address where this page is the home page. */
export const VOICE_NAME = "CallNext";
export const VOICE_HOST = "callnext.originutech.in";
export const VOICE_URL = `https://${VOICE_HOST}`;

/** Monthly plans. `minutes` is the call time included each month. */
export const VOICE_PLANS = [
  { name: "Starter", price: "₹999", minutes: 100 },
  { name: "Growth", price: "₹1,499", minutes: 150 },
  { name: "Pro", price: "₹2,499", minutes: 300 },
];

/** The price of each call minute beyond the plan's included minutes. */
export const VOICE_EXTRA_MINUTE = "₹8";

const CHAT_URL = "/chat?from=voice";
const LANGUAGES = "Telugu, Hindi or English";

const TITLE = `${VOICE_NAME}: AI Lead Caller for Your Business`;
const DESCRIPTION = `${VOICE_NAME} is an AI caller that phones the people who asked you to call, in ${LANGUAGES}, and sends you a summary of each call. From ${VOICE_PLANS[0].price} a month.`;

const STEPS = [
  ["A lead asks you to call", "Someone fills your form, replies to your ad or sends an enquiry, and leaves their number."],
  ["The AI calls them for you", `It says it is calling for your business, speaks in ${LANGUAGES}, and asks the few questions you chose.`],
  ["You get a short summary", "What they need, their area and when they want a call back. You call the ones who are ready."],
];

const RULES = [
  "It calls only people who gave you their number and asked to be contacted. No bought lists, no strangers.",
  "It never says it is a human. If someone asks, it says truthfully that it is an AI assistant.",
  "It says only the facts you give us. It does not invent prices, offers or promises.",
  "It never asks for an OTP, a password, card or bank details, and never takes payment on a call.",
  "If someone says they are not interested or asks not to be called, it thanks them and ends the call.",
];

const INCLUDED = [
  "Your own call script, written with you",
  `Calls in ${LANGUAGES}`,
  "A phone number for the AI's calls",
  "A summary of every call",
  "Setup done with you on WhatsApp",
];

const FAQS = [
  [
    "Is it ready to use today?",
    "It is in early access. We set up each business by hand, together with the owner on WhatsApp, and we check that your kind of leads can be connected before you pay anything.",
  ],
  [
    "Who does the AI call?",
    "Only people who gave your business their number and asked to be contacted, for example through a form, an ad or an enquiry. It is not for cold calling, and we do not call lists of strangers.",
  ],
  [
    "Which languages does it speak?",
    `${LANGUAGES}. You choose the language it starts in, and it can change to another of the three during the call.`,
  ],
  [
    "Does it tell people it is an AI?",
    "It introduces itself by name, as calling for your business. If someone asks whether they are talking to a person or a machine, it says truthfully that it is an AI assistant. It never claims to be human.",
  ],
  [
    "What is a call minute?",
    `Call time is counted per minute and rounded up for each call. Every plan includes a number of minutes each month; minutes beyond that are ${VOICE_EXTRA_MINUTE} each.`,
  ],
  [
    "How do my leads reach the AI?",
    "During setup we connect the place your leads arrive, such as a form or a sheet. If yours cannot be connected yet, we tell you before you pay.",
  ],
];

const EXTRA_STYLES = `
  .voice-hero { padding-top:64px; padding-bottom:40px; }
  .voice-hero h1 { font-size:clamp(30px,4vw,44px); max-width:20ch; }
  .voice-hero .lede { margin-top:18px; max-width:60ch; }
  .voice-hero .eyebrow { margin-bottom:16px; }
  .prose { max-width:760px; }
  .prose section { padding:28px 0; border-top:1px solid var(--line); }
  .prose h2 { font-size:clamp(22px,2.4vw,28px); margin-bottom:12px; }
  .prose section > p { color:var(--muted); line-height:1.65; margin:10px 0 0; }
  .prose ul, .prose ol { color:var(--muted); line-height:1.65; margin:10px 0 0; padding-left:22px; }
  .prose li { margin:6px 0; }
  .prose ol li strong { color:var(--ink, inherit); }
  .price-grid.three { grid-template-columns:repeat(3,1fr); max-width:1080px; }
  @media (max-width: 900px) { .price-grid.three { grid-template-columns:1fr; max-width:460px; } }
  .related { display:flex; flex-direction:column; gap:8px; margin-top:12px; }
`;

const tick = `<span class="tick" aria-hidden="true">✓</span>`;

function planHtml(plan) {
  return `<div class="plan">
          <h3>${escapeHtml(plan.name)}</h3>
          <div class="amount">${escapeHtml(plan.price)}</div>
          <div class="per">a month · ${plan.minutes} call minutes included</div>
          <ul>
            ${INCLUDED.map((line) => `<li>${tick} ${escapeHtml(line)}</li>`).join("\n            ")}
          </ul>
        </div>`;
}

/** `home` is where the name in the header leads: "/" on the product's own address. */
export function voicePage({ home = VOICE_PAGE_PATH } = {}) {
  const url = `${VOICE_URL}/`;
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${escapeHtml(TITLE)}</title>
<meta name="description" content="${escapeHtml(DESCRIPTION)}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${escapeHtml(TITLE)}">
<meta property="og:description" content="${escapeHtml(DESCRIPTION)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="${VOICE_NAME}">
${OG_IMAGE_TAGS}
${ICON_LINK}
<script type="application/ld+json">${jsonLd({ "@context": "https://schema.org", ...faqData(FAQS) })}</script>
${FONT_LINKS}
<style>${STYLES}${EXTRA_STYLES}</style>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header>
  <div class="wrap bar">
    <a class="brand" href="${home}"><span class="mark" aria-hidden="true">${icon.logo}</span> ${VOICE_NAME}</a>
    <div class="actions">
      <a class="btn btn-primary" href="${CHAT_URL}">Ask for a demo</a>
    </div>
  </div>
</header>
<main id="main">
  <div class="wrap voice-hero">
    <span class="eyebrow">AI Lead Caller · early access</span>
    <h1>An AI caller for the leads who asked you to call</h1>
    <p class="lede">When someone leaves their number and asks for a call, the AI phones them for you in ${LANGUAGES}, asks your questions and sends you a short summary. You call back the ones who are ready.</p>
    <div class="cta-row">
      <a class="btn btn-primary btn-lg" href="${CHAT_URL}">Ask for a demo on WhatsApp</a>
      <a class="btn btn-ghost btn-lg" href="#pricing">See prices</a>
    </div>
  </div>
  <div class="wrap prose">
    <section>
      <h2>How it works</h2>
      <ol>${STEPS.map(([t, b]) => `<li><strong>${escapeHtml(t)}.</strong> ${escapeHtml(b)}</li>`).join("")}</ol>
    </section>
    <section>
      <h2>What the AI will and will not do</h2>
      <ul>${RULES.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>
    </section>
    <section>
      <h2>Early access</h2>
      <p>This product is new. We are setting up the first businesses now, one at a time, with the owner on WhatsApp. Ask for a demo first; you pay only after you have heard it and we have confirmed it fits your leads.</p>
    </section>
  </div>
  <section id="pricing" class="final">
    <div class="wrap">
      <div class="head">
        <span class="eyebrow">Pricing</span>
        <h2>Three monthly plans</h2>
        <p class="lede">Pick by how many minutes of calls you need each month. Extra minutes are ${VOICE_EXTRA_MINUTE} each.</p>
      </div>
      <div class="price-grid three">
        ${VOICE_PLANS.map(planHtml).join("\n        ")}
      </div>
      <div class="cta-row">
        <a class="btn btn-primary btn-lg" href="${CHAT_URL}">Ask for a demo on WhatsApp</a>
      </div>
      <p class="assure"><span>${tick} Billed monthly</span><span>${tick} Prices in rupees</span><span>${tick} Pay only after your demo</span></p>
    </div>
  </section>
  <div class="wrap prose">
    <section id="faq">
      <h2>Questions</h2>
      ${FAQS.map(([q, a]) => `<details class="faq"><summary>${escapeHtml(q)}</summary><p>${escapeHtml(a)}</p></details>`).join("")}
    </section>
    <section>
      <h2>Also from us</h2>
      <nav class="related" aria-label="Related pages">
        <a href="${SITE_URL}/">MissedCall: turn missed calls into WhatsApp leads</a>
      </nav>
    </section>
  </div>
</main>
<footer>
  <div class="wrap foot">
    <a class="brand" href="${home}"><span class="mark" aria-hidden="true">${icon.logo}</span> ${VOICE_NAME}</a>
    <nav aria-label="Footer">
      <a href="${home}">Home</a>
      <a href="${CHAT_URL}">Ask for a demo</a>
      <a href="/privacy">Privacy</a>
      <a href="/terms">Terms</a>
    </nav>
  </div>
</footer>
</body></html>`;
}
