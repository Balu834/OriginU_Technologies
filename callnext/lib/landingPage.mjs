/**
 * The CallNext home page: the AI lead caller, with its own name, address and
 * prices. It is served at "/" on VOICE_HOST.
 *
 * It is in early access: each business is set up by hand, and the page says
 * so. Every statement here has to stay true of what we can deliver today.
 * In particular the page never states a response time, a result, a customer
 * or a number of calls, and it says plainly who the AI may call: the leads
 * the business collected itself, never bought lists or strangers.
 *
 * The call shown in the hero and in the "sample call" panel is made up, and
 * both are labelled as a sample. The AI's lines in it follow the same rules
 * the page promises: it does not quote a price or confirm a time.
 *
 * The prices live in VOICE_PLANS below and nowhere else.
 */
import { escapeHtml } from "./html.mjs";
import { STYLES, FONT_LINKS, HERO_SCRIPT, icon, jsonLd, faqData } from "./design.mjs";
import {
  CALL_LANGUAGES, INDIAN_LANGUAGES, SAMPLE_BUSINESS, LANGUAGES, LANGUAGES_COUNT, LANGUAGES_SHORT, ALL_LANGUAGE_NAMES, languagePath,
} from "./languages.mjs";
/** The sister product, linked once in the footer. */
const SITE_URL = "https://missedcall.originutech.in";

export const VOICE_PAGE_PATH = "/";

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

export const CHAT_URL = "/chat?from=voice";
export const COMPANY_URL = "https://originutech.in/";

// "AI calling agent" and "AI voice agent" are the words people in India type
// into Google for this (thousands of searches a month, against about ten for
// "AI lead caller"), so the title, description and FAQ use them.
const TITLE = `${VOICE_NAME}: AI Calling Agent in ${LANGUAGES_COUNT.replace("languages", "Languages")}`;
const DESCRIPTION = `${VOICE_NAME} is an AI calling agent for businesses in India. It phones all your leads in ${LANGUAGES_SHORT} and sends a summary. From ${VOICE_PLANS[0].price} a month.`;

/** What the product is and what it costs, for search engines. No ratings: there are no reviews yet. */
const APP_DATA = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: VOICE_NAME,
  url: `${VOICE_URL}/`,
  description: DESCRIPTION,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  offers: VOICE_PLANS.map((plan) => ({
    "@type": "Offer", name: plan.name, price: plan.price.replace(/\D/g, ""), priceCurrency: "INR",
  })),
  publisher: { "@type": "Organization", name: "OriginU Technologies", url: COMPANY_URL },
};

const STEPS = [
  ["Your leads come in", "New enquiries, ad leads, old leads and past customers: everyone whose number your business collected."],
  ["The AI calls them for you", `It says it is calling for your business, speaks in ${LANGUAGES}, and asks the few questions you chose.`],
  ["You get a short summary", "What they need, their area and when they want a call back. You call the ones who are ready."],
];

const RULES = [
  "It calls the leads your business collected: enquiries, ad leads, old leads and past customers. No bought lists, no strangers.",
  "It never says it is a human. If someone asks, it says truthfully that it is an AI assistant.",
  "It says only the facts you give us. It does not invent prices, offers or promises.",
  "It never asks for an OTP, a password, card or bank details, and never takes payment on a call.",
  "If someone says they are not interested or asks not to be called, it thanks them and ends the call.",
];

const INCLUDED = [
  "Your own call script, written with you",
  `Calls in ${LANGUAGES_SHORT}`,
  "A phone number for the AI's calls",
  "A summary of every call",
  "Setup done with you on WhatsApp",
];

const FAQS = [
  [
    "Is CallNext an AI calling agent or an AI voice agent?",
    `Both names mean the same thing here. ${VOICE_NAME} is an AI voice agent that makes phone calls for your business: it talks to your leads in ${LANGUAGES}, asks the questions you chose and writes a summary of each call.`,
  ],
  [
    "Is it like an AI telecaller?",
    "For the first call, yes. Like a telecaller, it phones each lead, asks your questions and notes the answers. It does not sell or negotiate: you call back the leads who are ready.",
  ],
  [
    "Is it ready to use today?",
    "It is in early access. We set up each business by hand, together with the owner on WhatsApp, and we check that your kind of leads can be connected before you pay anything.",
  ],
  [
    "Who does the AI call?",
    "All the leads your business collected itself: new enquiries, people who filled a form or replied to an ad, old leads and past customers. It is not for bought lists, and we do not call strangers.",
  ],
  [
    "Which languages does it speak?",
    `${ALL_LANGUAGE_NAMES}. You choose the language it starts in and the other languages it may change to during the call. You hear it in your language in the demo, before you pay.`,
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

/**
 * The sample call, turn by turn, in each of the three languages. Each turn
 * is [who speaks, the line, what it means in English]. The same made-up
 * call is the one playing on the hero's phone.
 */
const SAMPLE_CALL = [
  { id: "te", label: "తెలుగు", name: "Telugu", turns: [
    ["ai", `నమస్తే! ${SAMPLE_BUSINESS} నుంచి కాల్ చేస్తున్నాను. రెండు నిమిషాలు మాట్లాడగలరా?`, `Namaste! I am calling from ${SAMPLE_BUSINESS}. Can you talk for two minutes?`],
    ["them", "చెప్పండి.", "Yes, tell me."],
    ["ai", "మీరు మా వెబ్‌సైట్‌లో నంబర్ ఇచ్చారు కదా. మీకు ఏ సమస్య ఉంది?", "You left your number on our website. What problem do you have?"],
    ["them", "పంటి నొప్పి ఉంది. రేపు సాయంత్రం రావచ్చా?", "I have a toothache. Can I come tomorrow evening?"],
    ["ai", "సరే, రేపు సాయంత్రం అని నోట్ చేసుకున్నాను. క్లినిక్ వాళ్ళు టైమ్ కన్ఫర్మ్ చేస్తారు.", "Okay, I have noted tomorrow evening. The clinic team will confirm the time."],
    ["them", "ఫీజు ఎంత?", "What is the fee?"],
    ["ai", "అది క్లినిక్ వాళ్ళు చెప్తారు. మీ ప్రశ్న నోట్ చేసుకున్నాను. ధన్యవాదాలు!", "The clinic will tell you that. I have noted your question. Thank you!"],
  ] },
  { id: "hi", label: "हिन्दी", name: "Hindi", turns: [
    ["ai", `नमस्ते! मैं ${SAMPLE_BUSINESS} से बोल रही हूँ। क्या आप दो मिनट बात कर सकते हैं?`, `Namaste! I am calling from ${SAMPLE_BUSINESS}. Can you talk for two minutes?`],
    ["them", "हाँ, बताइए।", "Yes, tell me."],
    ["ai", "आपने हमारी वेबसाइट पर अपना नंबर दिया था। आपको क्या परेशानी है?", "You left your number on our website. What problem do you have?"],
    ["them", "दाँत में दर्द है। क्या मैं कल शाम आ सकता हूँ?", "I have a toothache. Can I come tomorrow evening?"],
    ["ai", "ठीक है, मैंने कल शाम नोट कर लिया है। क्लिनिक की टीम समय कन्फ़र्म करेगी।", "Okay, I have noted tomorrow evening. The clinic team will confirm the time."],
    ["them", "फ़ीस कितनी है?", "What is the fee?"],
    ["ai", "यह क्लिनिक की टीम बताएगी। मैंने आपका सवाल नोट कर लिया है। धन्यवाद!", "The clinic will tell you that. I have noted your question. Thank you!"],
  ] },
  { id: "en", label: "English", name: "English", turns: [
    ["ai", `Namaste! I am calling from ${SAMPLE_BUSINESS}. Can you talk for two minutes?`, ""],
    ["them", "Yes, tell me.", ""],
    ["ai", "You left your number on our website. What problem do you have?", ""],
    ["them", "I have a toothache. Can I come tomorrow evening?", ""],
    ["ai", "Okay, I have noted tomorrow evening. The clinic team will confirm the time.", ""],
    ["them", "What is the fee?", ""],
    ["ai", "The clinic will tell you that. I have noted your question. Thank you!", ""],
  ] },
];

/**
 * Example scripts by kind of business: where the lead comes from, what the
 * AI asks, and what the owner gets. Examples only; each business's own
 * script is written with the owner.
 */
const USE_CASES = [
  { label: "Clinic", from: "A patient fills the appointment form on your website and leaves a number.",
    asks: ["What do you need help with?", "Which day and time suits you?", "Is this your first visit?"],
    gets: "The need, the day and time they prefer, and whether it is a first visit." },
  { label: "Coaching centre", from: "A parent or student sends an enquiry from your ad or your website.",
    asks: ["Which course or class is it for?", "Is it for you or for your child?", "When can you visit or take a call?"],
    gets: "The course, who it is for, and when they are free to talk or visit." },
  { label: "Real estate", from: "A buyer asks about a property and leaves a number.",
    asks: ["Which area are you looking in?", "Is it to buy or to rent?", "When can you come for a site visit?"],
    gets: "The area, buy or rent, and the day they can visit." },
  { label: "Home services", from: "A customer asks for a repair or a service visit.",
    asks: ["What needs repair or service?", "Which area are you in?", "Which day suits you for a visit?"],
    gets: "The job, the area, and the day they want the visit." },
];

/** A few more inline icons, drawn like the ones in landing.mjs. */
export const ic = {
  wave: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/></svg>`,
  waveBig: `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  doc: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 3h7l4 4v14H7V3Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M14 3v4h4M10 12h5M10 16h5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  globe: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2"/><path d="M3 12h18M12 3c3.2 3 3.2 15 0 18M12 3c-3.2 3-3.2 15 0 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  shield: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.500 7-4.500 7-9V6l-7-3Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="m9 12 2 2 4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  pen: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="m13 7 4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  hash: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 4 7 20M17 4l-2 16M4 9h17M3 15h17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  stop: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2"/><path d="m6 6 12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  book: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M5 17a3 3 0 0 1 3-3h11" stroke="currentColor" stroke-width="2"/></svg>`,
  home: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m4 11 8-7 8 7v9h-5v-6H9v6H4v-9Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
  play: `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4.500v15a1 1 0 0 0 1.500.870l13-7.500a1 1 0 0 0 0-1.740l-13-7.500A1 1 0 0 0 6 4.500Z"/></svg>`,
  keys: `<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="6" cy="6" r="1.800"/><circle cx="12" cy="6" r="1.800"/><circle cx="18" cy="6" r="1.800"/><circle cx="6" cy="12" r="1.800"/><circle cx="12" cy="12" r="1.800"/><circle cx="18" cy="12" r="1.800"/><circle cx="6" cy="18" r="1.800"/><circle cx="12" cy="18" r="1.800"/><circle cx="18" cy="18" r="1.800"/></svg>`,
};

const USE_ICONS = [icon.plus, ic.book, ic.home, icon.gear];

/* Selector lists for the two sets of tabs, which are radio buttons and need no script. */
const langs = (make) => SAMPLE_CALL.map(({ id }) => make(id)).join(", ");
const uses = (make) => USE_CASES.map((_, i) => make(i)).join(", ");

const EXTRA_STYLES = `
  .vh { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }

  /* A thin bar along the top that fills as the page is read. */
  .progress { display:none; }
  @supports (animation-timeline: scroll()) {
    .progress {
      display:block; position:fixed; top:0; left:0; right:0; height:3px; z-index:70; pointer-events:none;
      transform-origin:0 50%; background:linear-gradient(90deg, #12a86b, #5df0a0);
      animation:cn-grow linear both; animation-timeline:scroll(root);
    }
    @keyframes cn-grow { from { transform:scaleX(0); } to { transform:scaleX(1); } }
  }

  /* ---------- Hero: words on the left, the call scene beside them on the first screen ---------- */
  .cn-hero {
    color:var(--ink); padding:50px 0 64px;
    background:
      radial-gradient(ellipse 46% 62% at 76% 44%, rgba(37,211,102,.20), transparent 70%),
      radial-gradient(ellipse 40% 45% at 4% 0%, rgba(37,211,102,.12), transparent 70%),
      var(--bg);
  }
  .cn-hero::before { opacity:1; background-image:radial-gradient(rgba(11,21,17,.10) 1px, transparent 1.5px); background-size:26px 26px; }
  /* The floor: the grid that runs back to the horizon under the phone. */
  .cn-hero::after { opacity:.6; height:38%; }
  .cn-grid { display:grid; grid-template-columns:minmax(0,1.04fr) minmax(0,.96fr); gap:44px; align-items:center; }
  .cn-top { position:relative; z-index:2; }
  .cn-hero h1 { color:var(--ink); font-size:clamp(36px,4.7vw,68px); line-height:1.04; letter-spacing:-.045em; text-wrap:balance; }
  /* The accent phrase: an italic serif in the brand colour, in the hero and in each section heading. */
  .it { font-family:"Fraunces",Georgia,"Times New Roman",serif; font-style:italic; font-weight:500;
        letter-spacing:-.02em; color:var(--accent); }
  .cn-hero h1 .it { display:block; font-size:1.06em; padding-bottom:.1em; text-wrap:balance; }
  .demo-sec .it, .final .it { color:var(--accent-bright); }
  .cn-hero p.lede { color:var(--muted); max-width:56ch; margin-top:24px; }
  .cn-hero .reassure { color:var(--muted); }
  .cn-hero .tick { color:var(--accent); }
  .cn-hero .badge { color:var(--accent); background:var(--accent-soft);
                    border-color:color-mix(in srgb, var(--accent) 24%, transparent); }
  .cn-hero .btn-primary {
    background:linear-gradient(180deg, color-mix(in srgb, var(--accent) 84%, #fff) 0%, var(--accent) 100%); color:var(--accent-ink);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.3), 0 14px 34px -12px color-mix(in srgb, var(--accent) 75%, transparent);
  }
  .cn-hero .btn-primary:hover { background:var(--accent-deep); }
  .cn-hero .btn-ghost { background:var(--card); color:var(--ink); border-color:var(--line); }
  .cn-hero .btn-ghost:hover { background:var(--card); color:var(--accent);
                              border-color:color-mix(in srgb, var(--accent) 40%, var(--line)); }
  .cn-hero .made-by { border-top:0; padding-top:0; margin-top:26px; color:var(--muted); }
  .cn-hero .made-by a { color:var(--ink); }

  /* The scene keeps turning a little, and its cards float, so the first screen is never still. */
  .scene { position:relative; }
  .cn-hero .mock { --sc:.84; margin-right:0; animation:cn-sway 9s ease-in-out infinite; }
  .cn-hero .f-alert { right:-116px; }
  @keyframes cn-sway { 0%, 100% { rotate:0 1 0 -3deg; } 50% { rotate:0 1 0 4deg; } }
  @keyframes cn-bob { 50% { translate:0 -9px; } }
  .cn-hero .stage.go .float, .cn-hero .stage.go .leadcard {
    animation-name:scene-drop, cn-bob; animation-duration:.65s, 6s; animation-iteration-count:1, infinite;
    animation-timing-function:cubic-bezier(.2,.9,.3,1.15), ease-in-out; animation-fill-mode:both, none;
  }
  .cn-hero .stage.go .f-lang { animation-duration:.65s, 7.2s; }
  .cn-hero .stage.go .f-alert { animation-duration:.65s, 5.4s; }
  .cn-hero .stage.go .leadcard { animation-duration:.65s, 6.6s; }
  @media (min-width: 1280px) { .cn-hero .mock { --sc:.94; } .cn-hero .f-alert { right:-168px; } }
  /* A big monitor: more room for both the words and the scene. */
  @media (min-width: 1500px) { .cn-grid { max-width:1300px; } .cn-hero h1 { font-size:74px; } .cn-hero .mock { --sc:1; } }
  /* A short laptop screen: a smaller scene, so the whole phone still shows without scrolling. */
  @media (min-width: 1001px) and (max-height: 860px) { .cn-hero { padding-top:30px; } .cn-hero .mock { --sc:.84; } }
  @media (min-width: 1001px) and (max-height: 760px) { .cn-hero .mock { --sc:.76; } }
  @media (max-width: 1000px) {
    .cn-hero { text-align:center; padding:60px 0 56px; }
    .cn-grid { grid-template-columns:1fr; gap:36px; }
    .cn-top { max-width:760px; margin:0 auto; }
    .cn-hero p.lede { margin-left:auto; margin-right:auto; }
    .cn-hero .cta-row, .cn-hero .reassure { justify-content:center; }
    .cn-hero .mock { --sc:1; }
    .cn-hero .f-alert { right:-178px; }
    .scene { padding-bottom:60px; }
  }
  @media (max-width: 720px) { .cn-hero .mock { --sc:.8; } }
  @media (max-width: 560px) {
    .cn-hero { padding-top:44px; } .cn-hero .mock { --sc:1; } .cn-hero .f-alert { right:-16px; } .scene { padding-bottom:0; }
  }

  /* The sound-wave band stands behind the phone in the same 3D space, so it turns with the scene. */
  .wave {
    position:absolute; left:50%; top:46%; width:1500px; height:300px; margin:-150px 0 0 -750px;
    display:flex; align-items:center; justify-content:space-between; pointer-events:none;
    transform:translateZ(-180px);
    -webkit-mask-image:linear-gradient(90deg, transparent 12%, #000 30%, #000 70%, transparent 88%);
    mask-image:linear-gradient(90deg, transparent 12%, #000 30%, #000 70%, transparent 88%);
  }
  /* Beside the words, the band fades out before it reaches them. */
  @media (min-width: 1001px) {
    .wave { -webkit-mask-image:linear-gradient(90deg, transparent 27%, #000 40%, #000 84%, transparent 100%);
            mask-image:linear-gradient(90deg, transparent 27%, #000 40%, #000 84%, transparent 100%); }
  }
  .wave i {
    display:block; flex:none; width:9px; height:var(--h); border-radius:999px; opacity:var(--o);
    background:linear-gradient(180deg, #5df0a0, #25d366 55%, #12a86b);
    animation:cn-wave var(--d) ease-in-out var(--l) infinite alternate;
  }
  @keyframes cn-wave { from { transform:scaleY(.38); } }
  @media (max-width: 900px) { .wave i:nth-child(2n) { display:none; } }
  @media (max-width: 560px) { .wave { height:220px; top:38%; } .wave i { width:7px; } }

  /* ---------- The languages, passing by ---------- */
  .greet { padding:30px 0 34px; background:var(--card); border-top:1px solid var(--line); border-bottom:1px solid var(--line);
           overflow:hidden; text-align:center; }
  .greet > p { font-size:13.5px; color:var(--muted); margin-bottom:16px; }
  .greet-run { display:flex; overflow:hidden;
               -webkit-mask-image:linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent);
               mask-image:linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent); }
  .greet-track { display:flex; flex:none; align-items:baseline; gap:64px; padding-right:64px;
                 animation:cn-marquee 44s linear infinite; }
  .greet-run:hover .greet-track { animation-play-state:paused; }
  .greet-track span { display:inline-flex; align-items:baseline; gap:10px; white-space:nowrap; }
  .greet-track b { font-family:var(--display); font-weight:600; font-size:clamp(21px,2.5vw,31px); letter-spacing:-.02em; }
  .greet-track small { font-family:var(--mono); font-size:10.5px; letter-spacing:.14em; text-transform:uppercase; color:var(--muted); }
  @keyframes cn-marquee { to { transform:translateX(-100%); } }

  /* A glowing dot runs along the line that joins the three steps. */
  .flow::after {
    content:""; position:absolute; top:48px; left:6%; width:10px; height:10px; border-radius:50%;
    background:#25d366; box-shadow:0 0 0 5px rgba(37,211,102,.18), 0 0 18px 4px rgba(37,211,102,.5);
    animation:cn-run 4.5s cubic-bezier(.5,0,.5,1) infinite;
  }
  @keyframes cn-run { from { left:6%; opacity:0; } 8%, 92% { opacity:1; } to { left:calc(94% - 10px); opacity:0; } }
  @media (max-width: 1080px) { .flow::after { display:none; } }

  /* ---------- Hero scene: a phone on a live call ---------- */
  .brand .mark.cn { background:linear-gradient(145deg, #5df0a0 0%, #12a86b 50%, #075e41 100%); }
  .screen.call {
    color:#eafff3;
    background:
      radial-gradient(120% 55% at 50% 0%, rgba(37,211,102,.26), transparent 62%),
      linear-gradient(180deg, #07261b 0%, #04130d 72%);
  }
  .call .status { background:transparent; color:#d7efe3; }
  .call .status .sig i { background:#d7efe3; }
  .call-top { text-align:center; padding:12px 18px 0; }
  .call-top .tag {
    display:inline-block; font-family:var(--mono); font-size:9.5px; font-weight:700; letter-spacing:.16em;
    text-transform:uppercase; color:#8fe9bb; border:1px solid rgba(93,240,160,.38); border-radius:999px; padding:3px 10px;
  }
  .orb {
    position:relative; width:74px; height:74px; border-radius:50%; margin:16px auto 10px;
    display:grid; place-items:center; color:#03170c;
    background:radial-gradient(circle at 35% 28%, #d6ffe6, #4be38e 38%, #12a86b 72%, #086444);
    box-shadow:0 0 0 7px rgba(37,211,102,.13), 0 0 0 16px rgba(37,211,102,.06),
               0 18px 40px -10px rgba(37,211,102,.75), inset 0 2px 6px rgba(255,255,255,.6);
  }
  .orb::before, .orb::after {
    content:""; position:absolute; inset:-5px; border-radius:50%; border:1.5px solid rgba(93,240,160,.5);
  }
  .orb::after { inset:-13px; border-color:rgba(93,240,160,.22); }
  .call-top b { display:block; font-family:var(--display); font-size:16px; letter-spacing:-.02em; color:#fff; }
  .call-top small { color:#9fd9bb; font-size:11.5px; }
  .eq { display:flex; gap:4px; justify-content:center; align-items:center; height:30px; margin:10px 0 2px; }
  .eq i {
    display:block; width:4px; height:100%; border-radius:3px; transform:scaleY(var(--h,.4));
    background:linear-gradient(180deg, #d6ffe6, #25d366);
  }
  .lines { display:flex; flex-direction:column; gap:7px; padding:10px 12px 8px; min-height:206px; }
  .line { max-width:88%; font-size:12.5px; line-height:1.42; padding:6px 10px 7px; border-radius:12px; }
  .line small {
    display:block; font-family:var(--mono); font-size:8.5px; font-weight:700; letter-spacing:.14em;
    text-transform:uppercase; opacity:.72; margin-bottom:1px;
  }
  .line.ai { align-self:flex-start; background:rgba(37,211,102,.15); border:1px solid rgba(93,240,160,.32);
             border-top-left-radius:4px; }
  .line.them { align-self:flex-end; background:rgba(255,255,255,.09); border:1px solid rgba(255,255,255,.16);
               color:#fff; border-top-right-radius:4px; }
  .call-keys { display:flex; justify-content:center; gap:20px; padding:6px 0 18px; }
  .call-keys span { width:42px; height:42px; border-radius:50%; display:grid; place-items:center;
                    background:rgba(255,255,255,.10); color:#fff; }
  .call-keys .end { background:linear-gradient(145deg, #ff6b6b, #e03131); transform:rotate(135deg); }

  .cn-hero .f-call .fi { background:linear-gradient(145deg, #4dabf7, #1c7ed6); }
  .f-lang {
    top:96px; right:-104px; transform:translateZ(110px); flex-direction:column; align-items:stretch; gap:6px;
    padding:10px; background:rgba(4,19,13,.86); color:#dff7ea;
    box-shadow:0 24px 50px -18px rgba(0,0,0,.6), 0 0 0 1px rgba(93,240,160,.38), 0 0 34px -8px rgba(37,211,102,.5);
  }
  .f-lang span { font-size:12.5px; font-weight:650; line-height:1.5; padding:4px 13px; border-radius:999px;
                 background:rgba(255,255,255,.08); text-align:center; white-space:nowrap; }
  .f-lang span.on { background:linear-gradient(180deg, #2ee07a, #1fbf62); color:#03170c; }
  @media (min-width: 1280px) { .f-lang { right:-128px; } }
  @media (max-width: 1000px) { .f-lang { right:-128px; } }
  @media (max-width: 560px) {
    .f-lang { top:118px; right:-34px; transform:translateZ(40px); }
    .lines { min-height:214px; }
  }

  /* The story: enquiry, the call rising, the lines one by one, then the summary. */
  .stage.wait .line { opacity:0; }
  .stage.go .line { animation:scene-pop .4s ease-out both; }
  .stage.go .line:nth-child(1) { animation-delay:1s; }
  .stage.go .line:nth-child(2) { animation-delay:1.7s; }
  .stage.go .line:nth-child(3) { animation-delay:2.3s; }
  .stage.go .line:nth-child(4) { animation-delay:3s; }
  .cn-hero .stage.go .f-lang { animation-delay:.7s; }
  .cn-hero .stage.go .leadcard { animation-delay:3.7s; }
  .cn-hero .stage.go .f-alert { animation-delay:4.2s; }
  .stage.go .eq i { animation:cn-eq 1s ease-in-out .9s 16 backwards; }
  .stage.go .eq i:nth-child(2n) { animation-duration:.74s; }
  .stage.go .eq i:nth-child(3n) { animation-duration:1.26s; }
  .stage.go .orb::before { animation:cn-ring 2.4s ease-out .9s 6 backwards; }
  .stage.go .orb::after { animation:cn-ring 2.4s ease-out 2.1s 6 backwards; }
  @keyframes cn-eq { 50% { transform:scaleY(1); } }
  @keyframes cn-ring { from { transform:scale(.9); opacity:1; } to { transform:scale(1.75); opacity:0; } }
  @keyframes cn-flip { from { opacity:0; transform:perspective(900px) rotateX(-10deg) translateY(14px); } }

  /* ---------- Sample call: pick a language, play the call ---------- */
  .langs, .uses { position:relative; }
  .langs > input, .uses > input { position:absolute; top:0; left:0; width:1px; height:1px; opacity:0; }
  .tongues {
    display:flex; justify-content:center; align-items:baseline; flex-wrap:wrap; gap:4px 40px; margin:0 auto 40px;
    font-family:var(--display); font-weight:800; font-size:clamp(30px,5.6vw,74px); line-height:1.3; letter-spacing:-.02em;
  }
  .tongues label { cursor:pointer; color:rgba(182,247,207,.26); border-radius:10px;
                   transition:color .25s ease, transform .25s ease; }
  .tongues label:hover { color:rgba(182,247,207,.6); transform:translateY(-2px); }
  ${langs((id) => `#lang-${id}:checked ~ .tongues [for="lang-${id}"]`)} {
    background:linear-gradient(100deg, #5df0a0 0%, #25d366 45%, #b6f7cf 100%);
    -webkit-background-clip:text; background-clip:text; color:transparent;
  }
  ${langs((id) => `#lang-${id}:focus-visible ~ .tongues [for="lang-${id}"]`)} {
    outline:2px solid var(--accent-bright); outline-offset:6px;
  }
  .console {
    max-width:1040px; margin:0 auto; border-radius:22px; overflow:hidden; text-align:left;
    border:1px solid var(--night-line);
    background:linear-gradient(180deg, rgba(255,255,255,.055), rgba(255,255,255,.02));
    box-shadow:0 0 0 8px rgba(255,255,255,.03), 0 40px 80px -30px rgba(0,0,0,.8), 0 0 90px -30px rgba(37,211,102,.4);
  }
  .c-bar { display:flex; align-items:center; gap:14px; padding:12px 18px; border-bottom:1px solid var(--night-line);
           font-size:13px; color:var(--night-muted); min-height:56px; }
  .c-bar b { color:#fff; font-weight:650; }
  .c-bar .tag { font-family:var(--mono); font-size:10px; font-weight:700; letter-spacing:.14em;
                text-transform:uppercase; color:#8fe9bb; border:1px solid rgba(93,240,160,.38); border-radius:999px; padding:3px 10px; }
  .play {
    margin-left:auto; display:inline-flex; align-items:center; gap:8px; cursor:pointer;
    font:inherit; font-size:13px; font-weight:650; color:#03170c; border:0; border-radius:999px; padding:8px 15px 8px 12px;
    background:linear-gradient(180deg, #2ee07a, #1fbf62); animation:cn-pulse 2.2s ease-out infinite;
  }
  .play[hidden] { display:none; }
  .console.playing .play { animation:none; }
  @keyframes cn-pulse { from { box-shadow:0 0 0 0 rgba(37,211,102,.55); } 70%, to { box-shadow:0 0 0 12px rgba(37,211,102,0); } }
  .c-grid { display:grid; grid-template-columns:1.2fr .8fr; }
  .turns-col { border-right:1px solid var(--night-line); }
  .console [data-lang] { display:none; }
  .turns { padding:24px 24px 26px; flex-direction:column; gap:15px; transform-origin:50% 0;
           animation:cn-flip .5s cubic-bezier(.2,.8,.3,1) both; }
  ${langs((id) => `#lang-${id}:checked ~ .console .turns[data-lang="${id}"]`)} { display:flex; }
  ${langs((id) => `#lang-${id}:checked ~ .console span[data-lang="${id}"]`)} { display:inline; }
  .turn { display:grid; grid-template-columns:36px 1fr; gap:13px; align-items:start; }
  .turn .spk { width:36px; height:36px; border-radius:50%; display:grid; place-items:center;
               font-family:var(--mono); font-size:10px; font-weight:700; letter-spacing:.04em; }
  .turn.ai .spk { color:#03170c; background:radial-gradient(circle at 35% 28%, #d6ffe6, #4be38e 40%, #12a86b 78%);
                  box-shadow:0 0 0 4px rgba(37,211,102,.14); }
  .turn.them .spk { color:#fff; background:rgba(255,255,255,.10); border:1px solid rgba(255,255,255,.18); }
  .turn p { font-size:15.5px; line-height:1.5; color:#f2f8f5; }
  .turn .en { display:block; font-size:13px; color:var(--night-muted); margin-top:2px; }
  .sum { padding:24px; display:flex; flex-direction:column; gap:16px; background:rgba(37,211,102,.055); }
  .sum .top { display:flex; align-items:center; justify-content:space-between; gap:10px; }
  .sum .top strong { font-family:var(--display); font-size:17px; letter-spacing:-.02em; color:#fff; }
  .sum .pill { background:rgba(37,211,102,.18); color:#8ff0b8; }
  .sum > p { font-size:14.5px; line-height:1.55; color:#dbe8e1; }
  .sum dl { display:grid; grid-template-columns:auto 1fr; gap:9px 16px; margin:0; font-size:14.5px;
            padding-top:14px; border-top:1px solid var(--night-line); }
  .sum dt { font-family:var(--mono); font-size:10px; letter-spacing:.1em; text-transform:uppercase;
            color:var(--night-muted); padding-top:4px; }
  .sum dd { margin:0; font-weight:600; color:#fff; }
  .marks { padding-top:14px; border-top:1px solid var(--night-line); }
  .marks small { display:block; font-size:12px; color:var(--night-muted); margin-bottom:9px; }
  .marks div { display:flex; flex-wrap:wrap; gap:7px; }
  .marks span { font-size:12px; font-weight:600; padding:5px 11px; border-radius:999px;
                border:1px solid var(--night-line); color:var(--night-muted); }
  .marks span.on { background:#25d366; border-color:#25d366; color:#03170c; }
  /* While the call plays, each turn and then each part of the summary arrives in order. */
  .console.playing .turn, .console.playing .sum > * { opacity:0; transform:translateY(10px); }
  .console.playing .turn.shown, .console.playing .sum > .shown {
    opacity:1; transform:none; transition:opacity .4s ease, transform .4s ease;
  }
  @media (max-width: 860px) {
    .c-grid { grid-template-columns:1fr; }
    .turns-col { border-right:0; border-bottom:1px solid var(--night-line); }
    .turns { padding:20px 18px 22px; }
    .sum { padding:20px 18px; }
    .c-bar { flex-wrap:wrap; gap:8px 12px; }
  }

  /* ---------- Examples by kind of business: words on the left, a sample card on a dotted panel ---------- */
  .use-tabs { display:flex; flex-wrap:wrap; justify-content:center; gap:10px; margin-bottom:28px; }
  .use-tabs label {
    display:inline-flex; align-items:center; gap:9px; cursor:pointer; padding:11px 18px; border-radius:999px;
    font-weight:650; font-size:14.5px; color:var(--muted); background:var(--card); border:1px solid var(--line);
    box-shadow:var(--shadow-sm); transition:color .2s ease, border-color .2s ease, background .2s ease, transform .2s ease;
  }
  .use-tabs label:hover { color:var(--ink); transform:translateY(-2px); }
  ${uses((i) => `#use-${i}:checked ~ .use-tabs [for="use-${i}"]`)} {
    color:var(--accent-ink); background:var(--accent); border-color:var(--accent);
  }
  ${uses((i) => `#use-${i}:focus-visible ~ .use-tabs [for="use-${i}"]`)} { outline:2px solid var(--accent); outline-offset:3px; }
  .use {
    display:none; grid-template-columns:1fr 1.05fr; max-width:1040px; margin:0 auto; overflow:hidden; text-align:left;
    background:var(--card); border:1px solid var(--line); border-radius:22px; box-shadow:var(--shadow);
    transform-origin:50% 0; animation:cn-flip .5s cubic-bezier(.2,.8,.3,1) both;
  }
  ${uses((i) => `#use-${i}:checked ~ .use[data-use="${i}"]`)} { display:grid; }
  .use-text { padding:36px 34px; display:flex; flex-direction:column; justify-content:center; gap:22px; }
  .use-text h3 { font-family:var(--display); font-size:26px; letter-spacing:-.03em; }
  .use-text small { display:block; font-family:var(--mono); font-size:10.5px; font-weight:700; letter-spacing:.14em;
                    text-transform:uppercase; color:var(--accent); margin-bottom:8px; }
  .use-text p { font-size:15.5px; line-height:1.55; }
  .use-panel {
    padding:36px 28px; display:grid; place-items:center; border-left:1px solid var(--line); perspective:900px;
    background-color:var(--wash); background-size:18px 18px;
    background-image:radial-gradient(color-mix(in srgb, var(--ink) 16%, transparent) 1px, transparent 1.5px);
  }
  .use-card {
    width:min(100%, 360px); background:var(--card); border:1px solid var(--line); border-radius:18px; padding:18px;
    box-shadow:var(--shadow-lg); transform:rotateY(-8deg) rotateX(3deg); transition:transform .45s ease;
  }
  .use:hover .use-card { transform:none; }
  .use-card-top { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:14px;
                  font-size:13px; font-weight:650; color:var(--muted); }
  .use-card-top span:first-child { display:inline-flex; align-items:center; gap:8px; }
  .use-card ul { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:9px; }
  .use-card li { align-self:flex-start; font-size:14.5px; line-height:1.4; padding:9px 14px; border-radius:14px;
                 border-top-left-radius:4px; background:var(--accent-soft);
                 border:1px solid color-mix(in srgb, var(--accent) 22%, transparent);
                 animation:scene-pop .4s ease-out calc(.35s + var(--i) * .28s) both; }
  .use-card-out { display:flex; align-items:center; gap:8px; margin-top:14px; padding-top:12px;
                  border-top:1px dashed var(--line); font-size:13px; font-weight:650; color:var(--accent); }
  @media (max-width: 820px) {
    .use { grid-template-columns:1fr; }
    .use-text { padding:26px 22px; }
    .use-panel { border-left:0; border-top:1px solid var(--line); padding:26px 18px; }
  }

  /* ---------- Rules, early access, plans ---------- */
  .rule { display:flex; gap:14px; align-items:flex-start; background:var(--card); border:1px solid var(--line);
          border-radius:14px; padding:16px 18px; margin-bottom:10px; box-shadow:var(--shadow-sm); }
  .rule .ico { flex:none; width:38px; height:38px; border-radius:12px; display:grid; place-items:center;
               color:var(--accent); background:var(--accent-soft);
               border:1px solid color-mix(in srgb, var(--accent) 14%, transparent); }
  .rule p { font-size:15px; line-height:1.55; padding-top:6px; }
  .early {
    margin-top:28px; border-radius:var(--radius); padding:22px;
    border:1px solid color-mix(in srgb, var(--accent) 30%, var(--line));
    background:linear-gradient(135deg, var(--accent-soft), var(--card) 75%);
  }
  .early b { display:block; font-family:var(--display); font-size:16px; margin-bottom:6px; }
  .early p { color:var(--muted); font-size:14.5px; line-height:1.6; }
  .early .btn { margin-top:16px; }
  .price-grid.three { grid-template-columns:repeat(3,1fr); max-width:1080px; }
  @media (max-width: 900px) { .price-grid.three { grid-template-columns:1fr; max-width:460px; } }
  .plan { transition:transform .18s ease-out, border-color .25s ease, box-shadow .25s ease; }
  .plan:hover { border-color:rgba(37,211,102,.55);
                box-shadow:0 0 0 1px rgba(37,211,102,.3), 0 30px 70px -30px rgba(37,211,102,.5); }
  .sister { margin-top:44px; }
  .sister a { color:var(--accent); font-weight:650; }

  /* ---------- Links to the search pages: chips in a section, a quiet row in the footer ---------- */
  .tongue-links { display:flex; flex-wrap:wrap; justify-content:center; gap:10px; max-width:940px; margin:0 auto; }
  .note + .tongue-links { margin-top:16px; }
  .tongue-links a {
    display:inline-flex; align-items:baseline; gap:8px; padding:10px 16px; border-radius:999px; text-decoration:none;
    font-weight:650; font-size:14.5px; color:var(--ink); background:var(--card); border:1px solid var(--line);
    box-shadow:var(--shadow-sm); transition:color .2s ease, border-color .2s ease, transform .2s ease;
  }
  .tongue-links a:hover { color:var(--accent); border-color:color-mix(in srgb, var(--accent) 40%, var(--line)); transform:translateY(-2px); }
  .tongue-links a small { font-weight:500; font-size:13px; color:var(--muted); }
  .tongue-links a[aria-current] { color:var(--accent-ink); background:var(--accent); border-color:var(--accent); }
  .tongue-links a[aria-current] small { color:inherit; opacity:.85; }
  .more { display:flex; flex-wrap:wrap; align-items:baseline; gap:8px 18px; margin-top:34px; padding-top:22px;
          border-top:1px solid var(--line); }
  .more b { font-size:13.5px; font-weight:650; color:var(--ink); }
  .more a { color:var(--muted); text-decoration:none; font-size:14px; }
  .more a:hover { color:var(--accent); }
  .more .gap { flex-basis:100%; height:0; }

  /* ---------- A search page's hero: the words, and one sample card where the home page has the phone ---------- */
  .crumbs { font-size:13.5px; color:var(--muted); margin-bottom:18px; }
  .crumbs a { color:var(--muted); text-decoration:none; }
  .crumbs a:hover { color:var(--accent); }
  .sp-scene { perspective:900px; display:grid; place-items:center; padding:10px 0; }
  .sp-scene .use-card { width:min(100%, 430px); text-align:left; }
  .sp-scene:hover .use-card { transform:none; }
  /* The card is the first thing read here, so its lines are there from the start rather than popping in. */
  .sp-scene .use-card li { font-size:16.5px; line-height:1.55; animation:none; }
  .sp-en { margin-top:12px; font-size:13.5px; line-height:1.5; color:var(--muted); }
  @media (max-width: 1000px) { .scene.sp-scene { padding-bottom:0; } }

  /* Cards lean toward the pointer; the script sets the angles and adds the class. */
  .tilt { transform:perspective(900px) rotateX(var(--rx,0deg)) rotateY(calc(var(--ry,0deg) + var(--arc,0deg))); }
  .tilt:hover { transform:perspective(900px) rotateX(var(--rx,0deg)) rotateY(calc(var(--ry,0deg) + var(--arc,0deg))) scale(1.015); }
  /* On wide screens the cards of a row stand on a gentle curve, like a wall that bends towards you. */
  @media (min-width: 1081px) {
    .flow .card:nth-child(1), #features .card:nth-child(3n+1), .price-grid.three .plan:nth-child(1) { --arc:7deg; }
    .flow .card:nth-child(3), #features .card:nth-child(3n), .price-grid.three .plan:nth-child(3) { --arc:-7deg; }
  }
  .tilt::after {
    content:""; position:absolute; inset:0; border-radius:inherit; pointer-events:none; opacity:0; transition:opacity .2s ease;
    background:radial-gradient(260px circle at var(--gx,50%) var(--gy,50%), rgba(93,240,160,.17), transparent 70%);
  }
  .tilt:hover::after { opacity:1; }

  @supports (animation-timeline: view()) {
    .rule, .plan, .early, .use-tabs, .greet-run {
      animation:tip-in linear backwards; animation-timeline:view(); animation-range:entry 0% entry 55%;
    }
    .console { animation:lay-flat linear backwards; animation-timeline:view(); animation-range:entry 0% cover 30%; }
  }
`;

/**
 * CallNext wears the shared layout in its own colours: a red-leaning purple
 * with pink highlights on a light page, and deep indigo for the dark
 * sections, where MissedCall is green. Another calling product uses a
 * blue-violet (#5e17eb); this purple is kept clearly apart from that shade.
 *
 * Each pair is [MissedCall's colour, CallNext's]. The rgb triplets cover the
 * rgba() glows. The styles above are written in MissedCall's colours too and
 * pass through the same list, so the two pages cannot drift apart in layout.
 */
const PALETTE = [
  // The brand colour, from pale to deep.
  ["37,211,102", "191,112,255"], ["93,240,160", "236,160,255"], ["182,247,207", "245,214,255"], ["12,127,87", "138,31,196"],
  ["#d6ffe6", "#fbeaff"], ["#bff3d6", "#f3d9ff"], ["#b6f7cf", "#f5d6ff"], ["#8fe9bb", "#e7b8ff"], ["#8ff0b8", "#e7b8ff"],
  ["#5df0a0", "#eca0ff"], ["#4be38e", "#d58cff"], ["#2ee07a", "#d58cff"], ["#25d366", "#bf70ff"], ["#1fbf62", "#a855f7"],
  ["#12a86b", "#9b30d9"], ["#0c7f57", "#8a1fc4"], ["#086444", "#5b1287"], ["#075e41", "#5b1287"], ["#e1f4ea", "#f6eaff"],
  // The same in dark mode.
  ["#2fc98a", "#cf8cff"], ["#1fa86f", "#bf70ff"], ["#12281e", "#24123a"], ["#04150e", "#1a0429"],
  // Text on the bright colour, and the night sections.
  ["#03170c", "#1a0429"], ["#04130d", "#0c0a1e"], ["#071d15", "#171236"], ["#07261b", "#1e1745"], ["4,19,13", "12,10,30"],
  ["#f2f8f5", "#f1f2fa"], ["#eafff3", "#f3f4fb"], ["#dff7ea", "#eceef8"], ["#dbe8e1", "#dfe2f2"], ["#d7efe3", "#dfe2f2"],
  ["#9fd9bb", "#b9bfdc"], ["#9fb6ab", "#9aa3c0"],
  // The greys, which lean green on MissedCall and blue here.
  ["#f6f9f7", "#f7f7fb"], ["#eef5f1", "#eff0f8"], ["#e2ebe6", "#e4e6f0"], ["#56675f", "#5a6078"], ["#0b1511", "#0d1020"],
  ["11,21,17", "13,16,32"],
  ["#0a100d", "#080b16"], ["#111a16", "#111528"], ["#eef4f0", "#eef0f8"], ["#93a79d", "#9aa3c0"], ["#1e2a24", "#1f2542"],
  ["#0e1713", "#0c1020"],
];

const recolor = (css) =>
  PALETTE.reduce(
    (out, [from, to]) =>
      out.replace(new RegExp(`(?<![0-9a-f#])${from.replace(/,/g, ",\\s*")}(?![0-9a-f])`, "gi"), to),
    css,
  );

/** The floating WhatsApp button keeps WhatsApp's own green: it is their mark, not ours. */
const WHATSAPP_STYLES = `
  .nav-login { font-weight:600; font-size:14.5px; text-decoration:none; color:var(--ink); padding:9px 12px; border-radius:10px; }
  .nav-login:hover { color:var(--accent); }
  .wa-float { background:#25d366; color:#03170c; box-shadow:0 10px 30px -6px rgba(37,211,102,.6); }
  .wa-float:hover { background:#1fbf62; }
`;

const CSS = recolor(STYLES + EXTRA_STYLES) + WHATSAPP_STYLES;

/** The browser-tab icon, drawn here so the page needs no file of its own. */
export const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eca0ff"/><stop offset=".5" stop-color="#9b30d9"/><stop offset="1" stop-color="#5b1287"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#g)"/><path d="M16 28v8M24 20v24M32 13v38M40 22v20M48 28v8" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>`;
export const ICON = `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(ICON_SVG)}">`;

export const tick = `<span class="tick" aria-hidden="true">✓</span>`;

const NAV = [
  ["#how", "How it works"],
  ["#sample", "Sample call"],
  ["#uses", "Examples"],
  ["#pricing", "Prices"],
  ["#faq", "Questions"],
];

/**
 * The picture shown when the page is shared: public/og-callnext.png, served
 * as a static file. Its source is scripts/og-callnext.html.
 */
const OG_TAGS = `<meta property="og:image" content="${VOICE_URL}/og-callnext.png">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${VOICE_NAME}: an AI calling agent phones a business's leads in ${LANGUAGES} and sends the owner a summary.">
<meta name="twitter:card" content="summary_large_image">`;

/**
 * What the page does after it loads: plays the sample call and leans
 * cards toward the pointer. The page reads completely without it.
 */
const PAGE_SCRIPT = `(function(){
var still=matchMedia('(prefers-reduced-motion: reduce)').matches;

var box=document.querySelector('.console'),btn=box&&box.querySelector('.play');
if(btn&&!still){
  var label=btn.querySelector('span'),timers=[];
  var stop=function(done){
    timers.forEach(clearTimeout);timers=[];box.classList.remove('playing');
    [].forEach.call(box.querySelectorAll('.shown'),function(n){n.classList.remove('shown');});
    label.textContent=done?'Play again':'Play the call';
  };
  var play=function(){
    stop();
    var items=[].filter.call(box.querySelectorAll('.turn, .sum > *'),function(n){return n.offsetParent;});
    box.classList.add('playing');label.textContent='Playing';
    items.forEach(function(n,i){timers.push(setTimeout(function(){n.classList.add('shown');},350+i*850));});
    timers.push(setTimeout(function(){stop(true);},900+items.length*850));
  };
  btn.hidden=false;
  btn.addEventListener('click',play);
  [].forEach.call(document.querySelectorAll('input[name=lang]'),function(r){r.addEventListener('change',function(){stop();});});
  if(window.IntersectionObserver&&matchMedia('(min-width: 861px)').matches){
    new IntersectionObserver(function(es,io){if(es[0].isIntersecting){io.disconnect();play();}},{threshold:.6}).observe(box);
  }
}

if(!still&&matchMedia('(hover: hover) and (pointer: fine)').matches){
  [].forEach.call(document.querySelectorAll('.plan, #features .card, #how .card'),function(el){
    el.classList.add('tilt');
    el.addEventListener('pointermove',function(ev){
      var r=el.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width,y=(ev.clientY-r.top)/r.height;
      el.style.setProperty('--ry',((x-.5)*9).toFixed(1)+'deg');el.style.setProperty('--rx',((.5-y)*9).toFixed(1)+'deg');
      el.style.setProperty('--gx',Math.round(x*100)+'%');el.style.setProperty('--gy',Math.round(y*100)+'%');
    });
    el.addEventListener('pointerleave',function(){el.style.removeProperty('--rx');el.style.removeProperty('--ry');});
  });
}
})();`;

const stepCard = (n, ico, [title, body]) => `
        <article class="card">
          <div class="num">${n}</div>
          <div class="ico">${ico}</div>
          <h3>${escapeHtml(title)}</h3>
          <p>${escapeHtml(body)}</p>
        </article>`;

export const featureCard = (ico, title, body) => `
        <article class="card">
          <div class="ico">${ico}</div>
          <h3>${escapeHtml(title)}</h3>
          <p>${escapeHtml(body)}</p>
        </article>`;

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

/** The hero's phone shows the first lines of the sample call, in short form. */
function heroScene() {
  const bars = [.35, .7, .5, .95, .6, .85, .4, .75, .3];
  return `<div class="stage">
        <div class="mock" role="img"
             aria-label="Sample call: a new lead comes in, ${VOICE_NAME} phones the person in Telugu and asks what they need, and a call summary is ready for the owner.">
          <div class="wave" aria-hidden="true">${waveBars()}</div>
          <div class="float f-call" aria-hidden="true">
            <span class="fi">${icon.list}</span>
            <span><b>New lead</b><small>Website form · just now</small></span>
          </div>
          <div class="float f-lang" aria-hidden="true">
            <span class="on" lang="te">తెలుగు</span><span lang="hi">हिन्दी</span><span>English</span>
          </div>
          <div class="phone">
            <div class="screen call" aria-hidden="true">
              <div class="island"></div>
              <div class="status"><span>10:42</span><span class="sig"><i style="height:5px"></i><i style="height:7px"></i><i style="height:9px"></i><i style="height:11px"></i></span></div>
              <div class="call-top">
                <span class="tag">Sample call</span>
                <div class="orb">${ic.waveBig}</div>
                <b>Calling Ravi</b>
                <small>for ${SAMPLE_BUSINESS}</small>
              </div>
              <div class="eq">${bars.map((h) => `<i style="--h:${h}"></i>`).join("")}</div>
              <div class="lines">
                <div class="line ai" lang="te"><small>AI</small>నమస్తే! ${SAMPLE_BUSINESS} నుంచి కాల్ చేస్తున్నాను.</div>
                <div class="line them" lang="te"><small>Ravi</small>చెప్పండి.</div>
                <div class="line ai" lang="te"><small>AI</small>మీకు ఏ సమస్య ఉంది?</div>
                <div class="line them" lang="te"><small>Ravi</small>పంటి నొప్పి. రేపు సాయంత్రం రావచ్చా?</div>
              </div>
              <div class="call-keys"><span>${icon.mic}</span><span class="end">${icon.phone}</span><span>${ic.keys}</span></div>
            </div>
          </div>
          <div class="float f-alert" aria-hidden="true">
            <span class="fi">${ic.doc}</span>
            <span><b>Summary ready</b><small>Sent to the owner</small></span>
          </div>
          <div class="leadcard" aria-hidden="true">
            <div class="top"><strong>Summary</strong><span class="pill">Interested</span></div>
            <dl>
              <dt>Need</dt><dd>Tooth pain</dd>
              <dt>Time</dt><dd>Tomorrow evening</dd>
            </dl>
            <div class="acts"><span class="a1">Call back</span><span class="a2">WhatsApp</span></div>
          </div>
        </div>
      </div>`;
}

/** The sample call as a console: the three languages as tabs, the turns, and what the owner receives. */
function sampleCall() {
  const turn = (lang) => ([who, line, en]) => `<div class="turn ${who}">
                <span class="spk" aria-hidden="true">${who === "ai" ? "AI" : "R"}</span>
                <p><span class="vh">${who === "ai" ? "AI" : "Ravi"}: </span><span lang="${lang}">${escapeHtml(line)}</span>${en ? `<span class="en">${escapeHtml(en)}</span>` : ""}</p>
              </div>`;
  return `<div class="langs" role="group" aria-label="The sample call, in three languages">
        ${SAMPLE_CALL.map(({ id }, i) => `<input type="radio" name="lang" id="lang-${id}"${i ? "" : " checked"}>`).join("")}
        <div class="tongues">${SAMPLE_CALL.map(({ id, label }) => `<label for="lang-${id}" lang="${id}">${label}</label>`).join("")}</div>
        <div class="console">
          <div class="c-bar">
            <div class="b-dots" aria-hidden="true"><i></i><i></i><i></i></div>
            <span><b>${SAMPLE_BUSINESS}</b> · call to Ravi</span>
            <span class="tag">Sample</span>
            <button class="play" type="button" hidden>${ic.play}<span>Play the call</span></button>
          </div>
          <div class="c-grid">
            <div class="turns-col">
              ${SAMPLE_CALL.map(({ id, turns }) => `<div class="turns" data-lang="${id}">
              ${turns.map(turn(id)).join("\n              ")}
            </div>`).join("\n              ")}
            </div>
            <div class="sum">
              <div class="top"><strong>What you receive</strong><span class="pill">Interested</span></div>
              <p>Ravi has a toothache and wants to come tomorrow evening. He asked about the fee. Please confirm a time with him.</p>
              <dl>
                <dt>Need</dt><dd>Tooth pain</dd>
                <dt>Time</dt><dd>Tomorrow evening</dd>
                <dt>Asked you</dt><dd>What is the fee?</dd>
                <dt>Language</dt><dd>${SAMPLE_CALL.map(({ id, name }) => `<span data-lang="${id}">${name}</span>`).join("")}</dd>
              </dl>
              <div class="marks">
                <small>Every call is marked as one of these</small>
                <div><span class="on">Interested</span><span>Maybe</span><span>Not interested</span><span>Call later</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>`;
}

/** Example scripts by kind of business, as tabs. */
function useCases() {
  return `<div class="uses" role="group" aria-label="Examples by kind of business">
        ${USE_CASES.map((_, i) => `<input type="radio" name="use" id="use-${i}"${i ? "" : " checked"}>`).join("")}
        <div class="use-tabs">${USE_CASES.map((u, i) => `<label for="use-${i}">${USE_ICONS[i]} ${escapeHtml(u.label)}</label>`).join("")}</div>
        ${USE_CASES.map((u, i) => `<article class="use" data-use="${i}">
          <div class="use-text">
            <h3>${escapeHtml(u.label)}</h3>
            <div><small>The lead</small><p>${escapeHtml(u.from)}</p></div>
            <div><small>You get</small><p>${escapeHtml(u.gets)}</p></div>
          </div>
          <div class="use-panel">
            <div class="use-card">
              <div class="use-card-top"><span>${icon.phone} The AI asks</span><span class="pill">Example</span></div>
              <ul>${u.asks.map((q, n) => `<li style="--i:${n}">${escapeHtml(q)}</li>`).join("")}</ul>
              <div class="use-card-out">${tick} Then a short summary for you</div>
            </div>
          </div>
        </article>`).join("\n        ")}
      </div>`;
}

/** The sound-wave band behind the hero's phone: bars tallest in the middle, each moving at its own pace. */
function waveBars(count = 72) {
  return Array.from({ length: count }, (_, i) => {
    const x = (i - (count - 1) / 2) / ((count - 1) / 2);
    const swell = Math.cos((x * Math.PI) / 2) ** 1.3;
    const ripple = 0.5 + 0.5 * Math.abs(Math.sin(i * 1.7) + Math.sin(i * 0.63)) / 2;
    const h = Math.round(26 + 250 * swell * ripple);
    const o = (0.22 + 0.5 * swell).toFixed(2);
    return `<i style="--h:${h}px;--o:${o};--d:${(0.8 + ((i * 37) % 7) * 0.13).toFixed(2)}s;--l:-${(((i * 53) % 10) * 0.11).toFixed(2)}s"></i>`;
  }).join("");
}

/** How the caller says hello in each language, for the strip that scrolls under the hero. */
const GREETINGS = CALL_LANGUAGES.map(({ code, hello, name }) => [code, hello, name]);

function greetings() {
  const track = (hidden) => `<div class="greet-track"${hidden ? ' aria-hidden="true"' : ""}>${GREETINGS.map(
    ([lang, text, name]) => `<span><b lang="${lang}">${text}</b><small>${name}</small></span>`,
  ).join("")}</div>`;
  return `<div class="greet">
    <p>Speaks to your leads in ${LANGUAGES}</p>
    <div class="greet-run">${track(false)}${track(true)}</div>
  </div>`;
}

/**
 * The parts every public page shares: the <head>, the header, the sections
 * that say the same thing everywhere, and the footer. The home page below
 * and the search pages (searchPages.mjs) are both built from them, so they
 * cannot drift apart.
 */

/** The menu as links. A page other than the home page passes "/", so each link leads to the home page's section. */
export const navLinks = (base = "") => NAV.map(([href, label]) => `<a href="${base}${href}">${escapeHtml(label)}</a>`).join("");

const brandHtml = (home) => `<a class="brand" href="${home}"><span class="mark cn" aria-hidden="true">${ic.wave}</span> ${VOICE_NAME}</a>`;

/** The page up to its header. `data` is the page's structured data, one object for each block. */
export function pageHead({ title, description, url, data = [] }) {
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="${VOICE_NAME}">
${OG_TAGS}
${ICON}
${data.map((d) => `<script type="application/ld+json">${jsonLd(d)}</script>`).join("\n")}
${FONT_LINKS}
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@1,9..144,500&display=swap">
<style>${CSS}</style>
</head>
<body class="has-chat">
<a class="skip" href="#main">Skip to content</a>
<div class="progress" aria-hidden="true"></div>
`;
}

/** `home` is where the name in the header leads: "/" on the product's own address. */
export function pageHeader({ home = VOICE_PAGE_PATH, links }) {
  return `<header>
  <input type="checkbox" id="nav-toggle" aria-label="Open navigation menu">
  <div class="wrap bar">
    ${brandHtml(home)}
    <nav class="links" aria-label="Primary">${links}</nav>
    <div class="actions">
      <a class="nav-login desktop-only" href="/login">Log in</a>
      <a class="btn btn-primary desktop-only" href="${CHAT_URL}">Ask for a demo</a>
      <label class="burger" for="nav-toggle" aria-label="Toggle navigation menu"><span></span></label>
    </div>
  </div>
  <div class="mobile-nav">
    <nav aria-label="Mobile">${links}<a href="/login">Log in</a></nav>
    <a class="btn btn-primary" href="${CHAT_URL}">Ask for a demo on WhatsApp</a>
  </div>
</header>`;
}

export const howSection = () => `  <section id="how" style="background:var(--wash);border-bottom:1px solid var(--line)">
    <div class="wrap">
      <div class="head">
        <span class="eyebrow">The process</span>
        <h2>How the AI calling agent <span class="it">works</span></h2>
        <p class="lede">Three steps. The AI makes the first call, you make the one that matters.</p>
      </div>
      <div class="grid g3 flow">${stepCard("01", icon.list, STEPS[0])}${stepCard("02", icon.phone, STEPS[1])}${stepCard("03", ic.doc, STEPS[2])}
      </div>
    </div>
  </section>`;

export const rulesSection = () => `  <section id="rules">
    <div class="wrap faq-grid">
      <div>
        <div class="head">
          <span class="eyebrow">The rules</span>
          <h2>What the AI will and <span class="it">will not do</span></h2>
          <p class="lede">Five rules it follows on every call, for every business.</p>
        </div>
        <div class="early">
          <b>Early access</b>
          <p>This product is new. We are setting up the first businesses now, one at a time, with the owner on WhatsApp. Ask for a demo first; you pay only after you have heard it and we have confirmed it fits your leads.</p>
          <a class="btn btn-primary" href="${CHAT_URL}">Ask for a demo</a>
        </div>
      </div>
      <div>
        ${RULES.map((r) => `<div class="rule"><span class="ico" aria-hidden="true">${ic.shield}</span><p>${escapeHtml(r)}</p></div>`).join("\n        ")}
      </div>
    </div>
  </section>`;

/** `faqs` is a list of [question, answer] pairs: the same list the page gives as FAQPage structured data. */
export const faqSection = (faqs) => `  <section id="faq" style="background:var(--wash);border-top:1px solid var(--line)">
    <div class="wrap faq-grid">
      <div>
        <div class="head">
          <span class="eyebrow">FAQ</span>
          <h2>Questions</h2>
          <p class="lede">Straight answers about what ${VOICE_NAME} does and what it costs.</p>
        </div>
        <div class="help">
          <b>Something else?</b>
          <p><a href="${CHAT_URL}">Message us on WhatsApp</a>. A real person replies.</p>
        </div>
      </div>
      <div>
        ${faqs.map(([q, a]) => `<details class="faq"><summary>${escapeHtml(q)}</summary><p>${escapeHtml(a)}</p></details>`).join("")}
      </div>
    </div>
  </section>`;

export const pricingSection = () => `  <section id="pricing" class="final">
    <div class="wrap">
      <div class="head">
        <span class="eyebrow">Pricing</span>
        <h2>Three <span class="it">monthly plans</span></h2>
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
  </section>`;

/** One chip for each Indian language, leading to that language's page. `current` marks the page being read. */
export const languageChips = (current = "") => `<div class="tongue-links">${INDIAN_LANGUAGES.map((l) => {
  const path = languagePath(l);
  return `<a href="${path}"${path === current ? ' aria-current="page"' : ""}>${l.name} <small lang="${l.code}">${l.native}</small></a>`;
}).join("")}</div>`;

/**
 * The page from its footer to its end. `more` is the row of links to the
 * search pages; the caller passes it in, so this file needs no list of them.
 */
export function pageFooter({ home = VOICE_PAGE_PATH, links, more = "" }) {
  return `<footer>
  <div class="wrap foot">
    <div class="foot-about">
      ${brandHtml(home)}
      <p>An AI caller for all your leads.</p>
      <p class="co">A product of <a href="${COMPANY_URL}" rel="noopener">OriginU Technologies</a>, Hyderabad</p>
    </div>
    <nav aria-label="Footer">
      <a href="${home}">Home</a>
      ${links}
      <a href="${CHAT_URL}">Ask for a demo</a>
      <a href="/login">Log in</a>
      <a href="/privacy">Privacy</a>
      <a href="/terms">Terms</a>
    </nav>
  </div>${more ? `\n  ${more}` : ""}
  <div class="wrap"><p class="fine sister">Also from us: <a href="${SITE_URL}/">MissedCall: turn missed calls into WhatsApp leads</a>. WhatsApp is a trademark of Meta Platforms, Inc.</p></div>
</footer>
<a class="wa-float" href="${CHAT_URL}">${icon.chat}<span>Chat with us</span></a>
<script>${PAGE_SCRIPT}</script>
</body></html>`;
}

/** The home page. `more` is the footer's row of links to the search pages. */
export function voicePage({ home = VOICE_PAGE_PATH, more = "" } = {}) {
  const url = `${VOICE_URL}/`;
  const links = navLinks();
  return `${pageHead({ title: TITLE, description: DESCRIPTION, url, data: [{ "@context": "https://schema.org", ...faqData(FAQS) }, APP_DATA] })}
${pageHeader({ home, links })}

<main id="main">

  <section class="hero cn-hero" id="top">
    <div class="wrap cn-grid">
      <div class="cn-top">
        <span class="badge"><span class="dot" aria-hidden="true"></span> Early access · set up with you on WhatsApp</span>
        <h1>You get leads. <span class="it">The AI calls them all.</span></h1>
        <p class="lede">New enquiries, ad leads, old leads and past customers: the AI phones them all for you in ${LANGUAGES}, asks your questions and sends you a short summary. You call back the ones who are ready.</p>
        <div class="cta-row">
          <a class="btn btn-primary btn-lg" href="${CHAT_URL}">Ask for a demo on WhatsApp</a>
          <a class="btn btn-ghost btn-lg" href="#sample">See a sample call</a>
        </div>
        <p class="reassure">
          <span>${tick} ${LANGUAGES_SHORT}</span>
          <span>${tick} Pay only after your demo</span>
          <span>${tick} Plans from ${VOICE_PLANS[0].price} a month</span>
        </p>
        <p class="made-by">A product of <a href="${COMPANY_URL}" rel="noopener">OriginU Technologies</a>, Hyderabad</p>
      </div>
      <div class="scene">
        ${heroScene()}
      </div>
    </div>
  </section>
  <script>${HERO_SCRIPT}</script>

  ${greetings()}

  <div class="facts">
    <div class="wrap">
      <div class="fact"><b>${CALL_LANGUAGES.length} languages</b><span>${LANGUAGES}; it can change during the call</span></div>
      <div class="fact"><b>Your script</b><span>it asks the questions you chose and says only your facts</span></div>
      <div class="fact"><b>Every call</b><span>ends with a short summary for you</span></div>
      <div class="fact"><b>${VOICE_PLANS[0].price}</b><span>a month to start, with ${VOICE_PLANS[0].minutes} call minutes included</span></div>
    </div>
  </div>

${howSection()}

  <section id="sample" class="demo-sec">
    <div class="wrap">
      <div class="head">
        <span class="eyebrow">Sample call</span>
        <h2>How a call goes, <span class="it">turn by turn</span></h2>
        <p class="lede">A made-up call for a dental clinic, shown in Telugu, Hindi and English. See what the AI does when it is asked the fee.</p>
      </div>
      ${sampleCall()}
      <p class="note">This is a sample. The clinic, the person and the details are made up.</p>
    </div>
  </section>

  <section id="uses">
    <div class="wrap">
      <div class="head">
        <span class="eyebrow">Your business</span>
        <h2>One caller, <span class="it">your questions</span></h2>
        <p class="lede">Four examples of what the AI can ask. Your own script is written with you, for your business.</p>
      </div>
      ${useCases()}
      <p class="note">These are examples. We write your questions with you during setup.</p>
    </div>
  </section>

  <section id="features" style="background:var(--wash);border-top:1px solid var(--line);border-bottom:1px solid var(--line)">
    <div class="wrap">
      <div class="head">
        <span class="eyebrow">What you get</span>
        <h2>Included in <span class="it">every plan</span></h2>
        <p class="lede">The plans differ only in how many call minutes you get each month.</p>
      </div>
      <div class="grid g3">${featureCard(ic.pen, "Your own call script", "Written with you: why the AI is calling, the questions it asks and the facts it may say.")}${featureCard(ic.globe, LANGUAGES_SHORT, `${ALL_LANGUAGE_NAMES}. You choose the language it starts in and the others it may change to during the call.`)}${featureCard(ic.hash, "A phone number for the AI's calls", "Every plan comes with a number that the AI uses for your business's calls.")}${featureCard(ic.doc, "A summary of every call", "What the person needs, when they want a call back, and any question they asked you.")}${featureCard(ic.stop, "It stops when asked", "If someone says they are not interested or asks not to be called, it thanks them and ends the call.")}${featureCard(icon.chat, "Setup done with you", "We set up each business by hand, together with the owner on WhatsApp.")}
      </div>
      <p class="note">The AI calling agent, language by language:</p>
      ${languageChips()}
    </div>
  </section>

${rulesSection()}

${faqSection(FAQS)}

${pricingSection()}
</main>

${pageFooter({ home, links, more })}`;
}
