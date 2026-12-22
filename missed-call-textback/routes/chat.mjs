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
 * "other". One value changes what the visitor sees: ?from=voice types a
 * greeting about the AI lead caller instead. That product's page has moved
 * to its own site (callnext.originutech.in, the callnext/ project), which
 * has its own /chat; this value stays for links that were already shared.
 */
import { supportWhatsAppDigits } from "./whatsappAssist.mjs";
import { log } from "../lib/logger.mjs";

export const CHAT_SOURCES = new Set([
  "site", "facebook", "instagram", "linkedin", "email", "x", "youtube", "qr", "search", "voice",
]);

export const CHAT_GREETING = "Hi, I'd like to know about MissedCall for my business.";

/** The greeting for ?from=voice. */
export const VOICE_GREETING = "Hi, I'd like to know about the AI lead caller for my business.";

/** The wa.me link the route sends people to, or "" without a usable support number. */
export function chatLink(config, greeting = CHAT_GREETING) {
  const digits = supportWhatsAppDigits(config);
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(greeting)}` : "";
}

export function handleChat(ctx, deps) {
  const raw = String(ctx.query?.get("from") ?? "").trim().toLowerCase();
  const from = CHAT_SOURCES.has(raw) ? raw : "other";
  const to = chatLink(deps?.config, from === "voice" ? VOICE_GREETING : CHAT_GREETING);
  log("chat_link_opened", { from, configured: Boolean(to) });
  return {
    status: 302,
    // no-store: every click reaches the server, so every click is counted.
    headers: { Location: to || "/", "Cache-Control": "no-store" },
    body: {},
  };
}
