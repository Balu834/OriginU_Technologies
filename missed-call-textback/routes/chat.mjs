/**
 * GET /chat — "Chat with us on WhatsApp".
 *
 * One short link for the site, posts, profiles and emails
 * (missedcall.originutech.in/chat?from=instagram). It opens a WhatsApp chat
 * with our support number with a greeting already typed, so the visitor
 * starts the conversation. That keeps us inside WhatsApp's rules: a
 * business may message people who wrote to it first, never cold lists.
 *
 * ?from= says where the link was shared. It is logged, so the logs show
 * which channel brings chats, and anything outside the list is logged as
 * "other". For the sources in SEEN_ON the typed greeting also says where
 * the visitor saw us, so whoever answers the chat can read it there.
 *
 * ?from=voice types a greeting about the AI lead caller instead. That
 * product's page has moved to its own site (callnext.originutech.in, in its
 * own repository), which has its own /chat; this value stays for links that
 * were already shared.
 */
import { supportWhatsAppDigits } from "./whatsappAssist.mjs";
import { log } from "../lib/logger.mjs";

export const CHAT_SOURCES = new Set([
  "site", "facebook", "instagram", "linkedin", "email", "x", "youtube", "qr", "search", "voice",
  "status", "google",
]);

/** Sources the typed greeting names, in the visitor's own words. */
const SEEN_ON = new Map([
  ["instagram", "I saw you on Instagram"],
  ["facebook", "I saw you on Facebook"],
  ["youtube", "I saw you on YouTube"],
  ["linkedin", "I saw you on LinkedIn"],
  ["status", "I saw your WhatsApp Status"],
  ["google", "I found you on Google"],
]);

/** Ends open, so the visitor types their business before sending. The space keeps their word apart from the colon. */
const ASK = "I'd like to know about MissedCall. My business is: ";

export const CHAT_GREETING = `Hi, ${ASK}`;

/** The greeting for ?from=voice. */
export const VOICE_GREETING = "Hi, I'd like to know about the AI lead caller for my business.";

/** The wa.me link the route sends people to, or "" without a usable support number. */
export function chatLink(config, greeting = CHAT_GREETING) {
  const digits = supportWhatsAppDigits(config);
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(greeting)}` : "";
}

const fromParam = (ctx) => String(ctx?.query?.get("from") ?? "").trim().toLowerCase();

function greetingFor(from) {
  if (from === "voice") return VOICE_GREETING;
  const seen = SEEN_ON.get(from);
  return seen ? `Hi, ${seen}. ${ASK}` : CHAT_GREETING;
}

/**
 * The source the home page's own chat links carry: the visitor's, when they
 * came by a link such as /?from=instagram, and "site" for anything else. Only
 * words from SEEN_ON are ever returned, so the result is safe to write into HTML.
 */
export function homeChatSource(ctx) {
  const raw = fromParam(ctx);
  return SEEN_ON.has(raw) ? raw : "site";
}

export function handleChat(ctx, deps) {
  const raw = fromParam(ctx);
  const from = CHAT_SOURCES.has(raw) ? raw : "other";
  const to = chatLink(deps?.config, greetingFor(from));
  log("chat_link_opened", { from, configured: Boolean(to) });
  return {
    status: 302,
    // no-store: every click reaches the server, so every click is counted.
    headers: { Location: to || "/", "Cache-Control": "no-store" },
    body: {},
  };
}
