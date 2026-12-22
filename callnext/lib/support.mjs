/**
 * How a visitor or a customer reaches us: a WhatsApp chat with our support
 * number, with the first message already typed so they start the
 * conversation. Without a support number set, the same links open an email.
 */
import { toE164 } from "./phone.mjs";

export const CHAT_GREETING = "Hi, I'd like to know about the AI lead caller for my business.";

function supportDigits(config) {
  const e164 = toE164(String(config?.SUPPORT_WHATSAPP_NUMBER ?? ""));
  return e164 ? e164.slice(1) : "";
}

/** A link that opens a chat (or an email) to us with `message` typed in. */
export function contactLink(config, message = CHAT_GREETING) {
  const digits = supportDigits(config);
  if (digits) return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  return `mailto:${config?.SUPPORT_EMAIL ?? ""}?subject=${encodeURIComponent("CallNext")}&body=${encodeURIComponent(message)}`;
}

/** The message a new customer sends to ask for their AI caller, carrying what we need to find their account. */
export function setupLink(config, workspace) {
  return contactLink(config, [
    "Hi, I created a CallNext account and want to set up my AI caller.",
    `Business: ${workspace.name}`,
    `Account ID: ${workspace.id}`,
  ].join("\n"));
}
