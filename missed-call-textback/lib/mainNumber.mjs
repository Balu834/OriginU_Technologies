/**
 * Sending from one number, answering on another.
 *
 * A business can end up sending from a WhatsApp number its customers don't
 * know: its usual number couldn't be connected, so a second one was. A
 * WhatsApp reply always goes back to the number that sent the message, and
 * nothing in the API can redirect it, so the customer is shown the usual
 * number instead: written into the first message, and handed over as a
 * contact card once the lead is saved.
 *
 * Meta rejects templates that link back into WhatsApp (wa.me buttons), so
 * the number goes in the text, where WhatsApp makes it tappable, and in a
 * contact card, which carries its own "Message" button.
 */
import { toE164 } from "./phone.mjs";
import { QR_PROVIDER } from "./qrGateway.mjs";

/** The first message for a business that sends from a second number. */
export const MAIN_NUMBER_TEMPLATE = "missed_call_main_number";

/**
 * Meta's codes for "this template can't be sent as asked": not created or
 * not approved yet in this language, wrong parameters, paused, disabled.
 * Any of these falls back to the business's usual template, so a template
 * still waiting for approval never costs a customer their message.
 */
const TEMPLATE_UNUSABLE = new Set([132000, 132001, 132005, 132007, 132012, 132015, 132016]);

export function templateUnusable(sendResult) {
  return TEMPLATE_UNUSABLE.has(Number(sendResult?.body?.error?.code));
}

/**
 * The number to point this business's customers at, in E.164, or null.
 *
 * Null unless the owner saved a main number AND it differs from the number
 * actually sending. A business on the QR route sends from its own number,
 * so there is nothing to point at.
 */
export function mainNumberFor(business, integration) {
  const main = toE164(business?.mainWhatsApp ?? "");
  if (!main) return null;
  if (integration?.provider === QR_PROVIDER) return null;
  const sending = toE164(integration?.displayPhoneNumber ?? "");
  if (sending && sending === main) return null;
  return main;
}

/** "+91 98855 36488" for an Indian mobile; any other number as given. */
export function displayPhone(e164) {
  const m = /^\+91(\d{5})(\d{5})$/.exec(String(e164 ?? ""));
  return m ? `+91 ${m[1]} ${m[2]}` : String(e164 ?? "");
}
