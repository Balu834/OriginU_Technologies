/**
 * The search pages: one for each Indian language the AI speaks, and a few
 * for the other words people type when they look for this (a city, a kind
 * of business, "AI telecaller", "AI voice agent").
 *
 * Each page says what the home page says, about one subject, and is built
 * from the home page's own parts. Sample lines are labelled as samples.
 * Like the home page, no page here names a customer or gives a customer
 * count, a response time or a result.
 */
import { escapeHtml } from "./html.mjs";
import { icon, faqData } from "./design.mjs";
import {
  CALL_LANGUAGES, INDIAN_LANGUAGES, SAMPLE_BUSINESS, OPENING_IN_ENGLISH, LANGUAGES, LANGUAGES_COUNT, LANGUAGES_SHORT,
  ALL_LANGUAGE_NAMES, languagePath,
} from "./languages.mjs";
import {
  VOICE_NAME, VOICE_URL, VOICE_PLANS, VOICE_EXTRA_MINUTE, CHAT_URL, ic, tick, featureCard, navLinks, languageChips,
  pageHead, pageHeader, pageFooter, howSection, rulesSection, faqSection, pricingSection,
} from "./landingPage.mjs";

const PRICE = VOICE_PLANS[0].price;
const MINUTES = VOICE_PLANS[0].minutes;
const TELUGU = CALL_LANGUAGES.find((l) => l.code === "te");

/* Answers that are the same on every page, in the home page's own words. */
const WHO_IT_CALLS = [
  "Who does the AI call?",
  "All the leads your business collected itself: new enquiries, people who filled a form or replied to an ad, old leads and past customers. It is not for bought lists, and we do not call strangers.",
];
const SAYS_IT_IS_AN_AI = [
  "Does it tell people it is an AI?",
  "It introduces itself by name, as calling for your business. If someone asks whether they are talking to a person or a machine, it says truthfully that it is an AI assistant. It never claims to be human.",
];
const COST = [
  "What does it cost?",
  `Three monthly plans, from ${PRICE} a month with ${MINUTES} call minutes included. Extra minutes are ${VOICE_EXTRA_MINUTE} each. You pay only after your demo.`,
];

const FACT_SCRIPT = ["Your script", "it asks the questions you chose and says only your facts"];
const FACT_SUMMARY = ["Every call", "ends with a short summary for you"];
const FACT_PRICE = [PRICE, `a month to start, with ${MINUTES} call minutes included`];
const FACT_LANGUAGES = [`${CALL_LANGUAGES.length} languages`, `${LANGUAGES}; it can change during the call`];

/** The page for one language. Its sample line is that language's opening line from languages.mjs. */
function languagePage(lang) {
  const { name } = lang;
  const others = name === "Hindi" ? "English" : "Hindi or English";
  return {
    path: languagePath(lang),
    short: name,
    label: `AI calling agent in ${name}`,
    title: `AI Calling Agent in ${name} | ${VOICE_NAME}`,
    description: `${VOICE_NAME} is an AI calling agent that phones your leads in ${name}, asks your questions and sends you a summary of each call. From ${PRICE} a month.`,
    h1: ["AI calling agent", `in ${name}`],
    lede: `${VOICE_NAME} phones all the leads your business collected and speaks to them in ${name}. It asks your questions and sends you a short summary. You call back the ones who are ready.`,
    promise: `Calls in ${name}`,
    card: {
      title: `How a call opens in ${name}`,
      tag: "Sample",
      lines: [[lang.opening, lang.code]],
      english: `In English: ${OPENING_IN_ENGLISH}`,
      out: `${SAMPLE_BUSINESS} is made up. Your script is written with you.`,
    },
    facts: [[lang.native, `calls in ${name}, and it can change language during the call`, lang.code], FACT_SCRIPT, FACT_SUMMARY, FACT_PRICE],
    about: {
      eyebrow: `In ${name}`,
      h2: ["An AI voice agent", `that speaks ${name}`],
      lede: `${name} is the main language of ${lang.where}. If your leads speak ${name}, the AI can make the first call to each of them in ${name}.`,
      points: [
        [ic.globe, `Everyday ${name}`, `It is set up to speak ${name} the way people talk on the phone, with the common English words mixed in.`],
        [ic.pen, `Your questions, in ${name}`, `Your call script is written with you in English. The AI asks it in ${name}: why it is calling, the questions you chose and the facts it may say.`],
        [ic.doc, "A summary you can read", "After each call you get a short summary in English: what the person needs, when they want a call back, and any question they asked you."],
      ],
    },
    faqs: [
      [
        `Can the AI voice agent call my leads in ${name}?`,
        `Yes. It can start every call in ${name} and hold the whole call in it: it says why it is calling, asks the questions you chose and notes the answers. You hear it in ${name} in your demo, before you pay.`,
      ],
      [
        "What if a lead answers in another language?",
        `During setup you choose the languages for your calls. If ${name} and ${others} are switched on, the AI can change language during the call when the person does.`,
      ],
      [
        `Will the call summary be in ${name}?`,
        "The summary you receive is in English. It says what the person needs, when they want a call back, and any question they asked you.",
      ],
      WHO_IT_CALLS,
      COST,
    ],
  };
}

/** The pages that are not about one language. */
const TOPIC_PAGES = [
  {
    path: "/ai-calling-agent-in-hyderabad",
    short: "Hyderabad",
    label: "AI calling agent in Hyderabad",
    title: `AI Calling Agent in Hyderabad | ${VOICE_NAME}`,
    description: `${VOICE_NAME} is an AI calling agent made in Hyderabad. It phones your leads in Telugu, Hindi or English and sends you a summary of each call. From ${PRICE} a month.`,
    h1: ["AI calling agent", "in Hyderabad"],
    lede: `${VOICE_NAME} is made in Hyderabad by OriginU Technologies. It phones all the leads your business collected, in Telugu, Hindi or English, asks your questions and sends you a short summary.`,
    promise: "Telugu, Hindi and English",
    card: {
      title: "How a call opens in Telugu",
      tag: "Sample",
      lines: [[TELUGU.opening, "te"]],
      english: `In English: ${OPENING_IN_ENGLISH}`,
      out: `${SAMPLE_BUSINESS} is made up. Your script is written with you.`,
    },
    facts: [["Hyderabad", `where ${VOICE_NAME} is made, by OriginU Technologies`], FACT_LANGUAGES, FACT_SCRIPT, FACT_PRICE],
    about: {
      eyebrow: "In Hyderabad",
      h2: ["An AI voice agent", "for Hyderabad leads"],
      lede: "A lead in Hyderabad may answer the phone in Telugu, in Hindi or in English. The AI can start in one and change to another during the call.",
      points: [
        [ic.globe, "Telugu, Hindi and English", "You choose the language it starts in. If the person answers in another of the three, it can change during the call."],
        [icon.chat, "Set up with you on WhatsApp", "We set up each business by hand, together with the owner. Your call script is written with you, for your business."],
        [ic.home, "For local businesses", "Clinics, coaching centres, real estate and home services are the examples on our home page. Your own questions are written with you."],
      ],
    },
    faqs: [
      [
        "Do you only work with businesses in Hyderabad?",
        `No. We are based in Hyderabad, and setup is done on WhatsApp, so a business anywhere in India can use ${VOICE_NAME}.`,
      ],
      [
        "Which languages can it use?",
        `${ALL_LANGUAGE_NAMES}. Telugu, Hindi and English can all be switched on for the same call.`,
      ],
      WHO_IT_CALLS,
      SAYS_IT_IS_AN_AI,
      COST,
    ],
  },
  {
    path: "/ai-calling-agent-for-real-estate",
    short: "Real estate",
    label: "AI calling agent for real estate",
    title: `AI Calling Agent for Real Estate Leads | ${VOICE_NAME}`,
    description: `${VOICE_NAME} phones your property leads, asks the area, buy or rent and when they can visit, and sends you a summary. In ${LANGUAGES_COUNT}. From ${PRICE} a month.`,
    h1: ["AI calling agent", "for real estate leads"],
    lede: `A buyer asks about a property and leaves a number. ${VOICE_NAME} phones them, asks the questions you chose and sends you a short summary. You call back the buyers who are ready for a site visit.`,
    promise: LANGUAGES_SHORT,
    card: {
      title: "The AI asks",
      tag: "Example",
      lines: [["Which area are you looking in?"], ["Is it to buy or to rent?"], ["When can you come for a site visit?"]],
      out: "Then a short summary for you",
    },
    facts: [["Site visits", "it asks when the buyer can visit; you confirm the time"], FACT_SCRIPT, FACT_LANGUAGES, FACT_PRICE],
    about: {
      eyebrow: "For real estate",
      h2: ["An AI voice agent", "for property enquiries"],
      lede: "It makes the first call to each buyer or tenant who asked about a property, in their language, and tells you what they are looking for.",
      points: [
        [icon.list, "Old leads too", "Enquiries from last month or last year that nobody called back: the AI can phone them as well, as long as your business collected the numbers itself."],
        [ic.shield, "No price it was not given", "It says only the facts you give us. If a buyer asks a price or an offer it does not know, it notes the question for you."],
        [ic.globe, "In the buyer's language", `${ALL_LANGUAGE_NAMES}. It can change language during the call.`],
      ],
    },
    faqs: [
      [
        "Can it call leads from my ads and my website?",
        "Yes, if they are your own leads: people who asked about your property and left a number. During setup we connect the place your leads arrive, such as a form or a sheet. If yours cannot be connected yet, we tell you before you pay.",
      ],
      [
        "Does it book site visits?",
        "It asks when the buyer can visit and notes the day. It does not confirm a time: you or your team confirm it with the buyer.",
      ],
      [
        "Does it cold call people who never asked?",
        "No. It calls the leads your business collected: enquiries, ad leads, old leads and past customers. No bought lists, no strangers.",
      ],
      SAYS_IT_IS_AN_AI,
      COST,
    ],
  },
  {
    path: "/ai-telecaller",
    short: "AI telecaller",
    label: "AI telecaller",
    title: `AI Telecaller for Your Leads | ${VOICE_NAME}`,
    description: `${VOICE_NAME} is an AI telecaller for the first call: it phones your leads, asks your questions and notes the answers, in ${LANGUAGES_COUNT}. From ${PRICE} a month.`,
    h1: ["An AI telecaller", "for the first call"],
    lede: `Like a telecaller, ${VOICE_NAME} phones each lead, says why it is calling, asks your questions and notes the answers. It does not sell or negotiate: you call back the leads who are ready.`,
    promise: LANGUAGES_SHORT,
    card: {
      title: "On every call",
      tag: "What it does",
      lines: [["Says it is calling for your business"], ["Asks the questions you chose"], ["Notes the answers, and any question for you"]],
      out: "Then a short summary for you",
    },
    facts: [["First call", "to every lead your business collected"], FACT_SCRIPT, FACT_SUMMARY, FACT_PRICE],
    about: {
      eyebrow: "AI telecalling",
      h2: ["What an AI telecaller", "does and does not do"],
      lede: "It takes the first call off your hands. The calls that need a person stay with you.",
      points: [
        [ic.stop, "It does not sell", "It does not sell, negotiate or take payment, and it never asks for an OTP, a password, card or bank details."],
        [ic.shield, "It never claims to be human", "It introduces itself by name, as calling for your business. If someone asks, it says truthfully that it is an AI assistant."],
        [ic.hash, "Counted in call minutes", `Every plan includes call minutes each month: ${MINUTES} on the ${PRICE} plan. Extra minutes are ${VOICE_EXTRA_MINUTE} each.`],
      ],
    },
    faqs: [
      [
        "Can an AI telecaller replace my telecalling team?",
        "No, and it is not meant to. It makes the first call to every lead and tells you who is ready. Selling, negotiating and closing stay with you or your team.",
      ],
      [
        "Is this telecalling software or an auto dialer?",
        `Neither. Telecalling software and auto dialers help people make calls. ${VOICE_NAME} makes the call itself and sends you a summary.`,
      ],
      [
        "Which languages does the AI telecaller speak?",
        `${ALL_LANGUAGE_NAMES}. You choose the language it starts in and the other languages it may change to during the call.`,
      ],
      WHO_IT_CALLS,
      SAYS_IT_IS_AN_AI,
      COST,
    ],
  },
  {
    path: "/ai-voice-agent",
    short: "AI voice agent",
    label: "AI voice agent",
    title: `AI Voice Agent for Business Calls in India | ${VOICE_NAME}`,
    description: `An AI voice agent is software that talks on a phone call. ${VOICE_NAME}'s phones your leads in ${LANGUAGES_COUNT} and sends you a summary. From ${PRICE} a month.`,
    h1: ["An AI voice agent", "that calls your leads"],
    lede: `An AI voice agent is software that listens and talks on a phone call. ${VOICE_NAME} is one built for a single job: it phones the leads your business collected, asks your questions and sends you a short summary.`,
    promise: LANGUAGES_SHORT,
    card: {
      title: "On every call",
      tag: "What it does",
      lines: [["Listens to what the person says"], ["Asks and answers in their language"], ["Writes a short summary for you"]],
      out: "You call back the ones who are ready",
    },
    facts: [FACT_LANGUAGES, FACT_SCRIPT, FACT_SUMMARY, FACT_PRICE],
    about: {
      eyebrow: "AI voice agents",
      h2: ["What an AI voice agent is,", "in plain words"],
      lede: "It is not a recording and not a menu of key presses. It holds a short conversation, one turn at a time.",
      points: [
        [icon.phone, "How it works", "It turns the person's speech into text, decides what to say from your script, and speaks the reply. It does this for each turn of the call."],
        [ic.globe, "Built for Indian languages", `${ALL_LANGUAGE_NAMES}. It can change language during the call.`],
        [ic.shield, "One job, by the rules", "It calls only your own leads, says only the facts you give us, and stops when someone asks not to be called."],
      ],
    },
    faqs: [
      [
        "What is an AI voice agent?",
        "Software that can hold a phone call: it listens to the person, works out what to say, and speaks. A business gives it a script, so it knows why it is calling and what to ask.",
      ],
      [
        "Is an AI voice agent the same as an AI calling agent?",
        `Here, yes. Both names mean software that talks on a phone call. ${VOICE_NAME} is an AI voice agent that makes calls to your leads.`,
      ],
      [
        "Is it an IVR?",
        "No. An IVR plays recorded menus and waits for a key press. An AI voice agent listens and talks in ordinary sentences.",
      ],
      WHO_IT_CALLS,
      SAYS_IT_IS_AN_AI,
      COST,
    ],
  },
];

/** Every search page, in the order the sitemap and the links list them. */
export const SEARCH_PAGES = [...INDIAN_LANGUAGES.map(languagePage), ...TOPIC_PAGES];

const topicLinks = (current) =>
  TOPIC_PAGES.filter((p) => p.path !== current).map((p) => `<a href="${p.path}">${escapeHtml(p.short)}</a>`).join(" · ");

/** The footer's row of links to every search page, on every public page. */
export const MORE_PAGES = `<div class="wrap"><nav class="more" aria-label="More pages">
    <b>AI calling agent in</b>${INDIAN_LANGUAGES.map((l) => `<a href="${languagePath(l)}">${l.name}</a>`).join("")}
    <span class="gap"></span>
    <b>Also</b>${TOPIC_PAGES.map((p) => `<a href="${p.path}">${escapeHtml(p.short)}</a>`).join("")}
  </nav></div>`;

function cardHtml({ title, tag, lines, english = "", out }) {
  return `<div class="use-card">
          <div class="use-card-top"><span>${icon.phone} ${escapeHtml(title)}</span><span class="pill">${escapeHtml(tag)}</span></div>
          <ul>${lines.map(([text, lang], n) => `<li style="--i:${n}"${lang ? ` lang="${lang}"` : ""}>${escapeHtml(text)}</li>`).join("")}</ul>
          ${english ? `<p class="sp-en">${escapeHtml(english)}</p>` : ""}
          <div class="use-card-out">${tick} ${escapeHtml(out)}</div>
        </div>`;
}

export function searchPage(page) {
  const url = `${VOICE_URL}${page.path}`;
  const links = navLinks("/");
  const data = [
    { "@context": "https://schema.org", ...faqData(page.faqs) },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: VOICE_NAME, item: `${VOICE_URL}/` },
        { "@type": "ListItem", position: 2, name: page.label, item: url },
      ],
    },
  ];
  return `${pageHead({ title: page.title, description: page.description, url, data })}
${pageHeader({ home: "/", links })}

<main id="main">

  <section class="hero cn-hero" id="top">
    <div class="wrap cn-grid">
      <div class="cn-top">
        <p class="crumbs"><a href="/">${VOICE_NAME}</a> / ${escapeHtml(page.label)}</p>
        <span class="badge"><span class="dot" aria-hidden="true"></span> Early access · set up with you on WhatsApp</span>
        <h1>${escapeHtml(page.h1[0])} <span class="it">${escapeHtml(page.h1[1])}</span></h1>
        <p class="lede">${escapeHtml(page.lede)}</p>
        <div class="cta-row">
          <a class="btn btn-primary btn-lg" href="${CHAT_URL}">Ask for a demo on WhatsApp</a>
          <a class="btn btn-ghost btn-lg" href="/#sample">See a sample call</a>
        </div>
        <p class="reassure">
          <span>${tick} ${escapeHtml(page.promise)}</span>
          <span>${tick} Pay only after your demo</span>
          <span>${tick} Plans from ${PRICE} a month</span>
        </p>
      </div>
      <div class="scene sp-scene">
        ${cardHtml(page.card)}
      </div>
    </div>
  </section>

  <div class="facts">
    <div class="wrap">
      ${page.facts.map(([b, span, lang]) => `<div class="fact"><b${lang ? ` lang="${lang}"` : ""}>${escapeHtml(b)}</b><span>${escapeHtml(span)}</span></div>`).join("\n      ")}
    </div>
  </div>

  <section id="about">
    <div class="wrap">
      <div class="head">
        <span class="eyebrow">${escapeHtml(page.about.eyebrow)}</span>
        <h2>${escapeHtml(page.about.h2[0])} <span class="it">${escapeHtml(page.about.h2[1])}</span></h2>
        <p class="lede">${escapeHtml(page.about.lede)}</p>
      </div>
      <div class="grid g3">${page.about.points.map(([ico, title, body]) => featureCard(ico, title, body)).join("")}
      </div>
    </div>
  </section>

${howSection()}

${rulesSection()}

${faqSection(page.faqs)}

  <section id="languages">
    <div class="wrap">
      <div class="head">
        <span class="eyebrow">Languages</span>
        <h2>One caller, <span class="it">${LANGUAGES_COUNT}</span></h2>
        <p class="lede">The same AI calling agent, in the language your leads speak. English too.</p>
      </div>
      ${languageChips(page.path)}
      <p class="note">Also: ${topicLinks(page.path)}</p>
    </div>
  </section>

${pricingSection()}
</main>

${pageFooter({ home: "/", links, more: MORE_PAGES })}`;
}
