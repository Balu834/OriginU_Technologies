/**
 * GET /demo — "Try it on WhatsApp".
 *
 * One short link (missedcall.originutech.in/demo?from=email) that opens a
 * WhatsApp chat with our own demo line, with a customer's message already
 * typed. The visitor sends it and gets the questions their own customers
 * would get after a missed call. They write first, so no template is sent
 * and WhatsApp's rules are kept, the same as on /chat.
 *
 * The typed message is one clause, with no comma or full stop, on purpose:
 * the conversation takes the first clause of a first message as what the
 * customer needs (lib/extract.mjs), so the next reply asks for the area.
 *
 * ?from= says where the link was shared and is logged, as on /chat.
 */
import { CHAT_SOURCES } from "./chat.mjs";
import { log } from "../lib/logger.mjs";
import { toE164 } from "../lib/phone.mjs";

export const DEMO_MESSAGE = "I need an appointment for tooth pain";

/** The wa.me link the route sends people to, or "" without a usable demo number. */
export function demoLink(config) {
  const e164 = toE164(String(config?.DEMO_WHATSAPP_NUMBER ?? ""));
  return e164 ? `https://wa.me/${e164.replace(/\D/g, "")}?text=${encodeURIComponent(DEMO_MESSAGE)}` : "";
}

export function handleDemo(ctx, deps) {
  const raw = String(ctx.query?.get("from") ?? "").trim().toLowerCase();
  const from = CHAT_SOURCES.has(raw) ? raw : "other";
  const to = demoLink(deps?.config);
  log("demo_link_opened", { from, configured: Boolean(to) });
  return {
    status: 302,
    // no-store: every click reaches the server, so every click is counted.
    // Without a demo number the visitor lands on the demo video instead.
    headers: { Location: to || "/#demo", "Cache-Control": "no-store" },
    body: {},
  };
}
